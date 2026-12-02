import { X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:https";
import type { AddressInfo } from "node:net";
import tls from "node:tls";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { SessionData } from "../src/auth/session-store.js";
import { SapClient, SapNetworkError } from "../src/sap/client.js";
import { networkErrorCode, withIncompleteChainRecovery } from "../src/sap/tls-chain.js";

/**
 * Reproduces xflow.bearingpoint.com as of 2026-12: the server sends only its leaf certificate,
 * not the intermediate. Browsers and curl fill the gap themselves (AIA "CA Issuers" download);
 * Node's fetch does not, so every call failed with a bare "TypeError: fetch failed"
 * (cause UNABLE_TO_VERIFY_LEAF_SIGNATURE). Fixtures: test/fixtures/tls (see its README).
 */
const fx = (f: string) => readFileSync(new URL(`./fixtures/tls/${f}`, import.meta.url));
const ROOT = fx("root.pem").toString();
// Compared by fingerprint: git may check the PEM out with CRLF line endings (Windows).
const INTER_FP = new X509Certificate(fx("inter.pem")).fingerprint256;
const INTER_DER = new Uint8Array(fx("inter.der"));
const AIA_URL = "http://ca.test.invalid/inter.crt";

const canSetCAs = typeof tls.setDefaultCACertificates === "function";

let server: Server;
let origin: string;
const hits: string[] = [];
let savedCAs: string[] = [];

beforeAll(async () => {
  // Only the leaf: the incomplete chain under test.
  server = createServer({ key: fx("leaf.key"), cert: fx("leaf.pem") }, (req, res) => {
    hits.push(req.url ?? "");
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ id: "AEXAMPLE" }));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  origin = `https://localhost:${(server.address() as AddressInfo).port}`;
  if (canSetCAs) {
    savedCAs = tls.getCACertificates("default");
    // Trust the test root only — like the real DigiCert root sits in Node's bundled store.
    tls.setDefaultCACertificates([...savedCAs, ROOT]);
  }
});
afterAll(async () => {
  if (canSetCAs) tls.setDefaultCACertificates(savedCAs);
  await new Promise((r) => server.close(r));
});
afterEach(() => {
  if (canSetCAs) tls.setDefaultCACertificates([...savedCAs, ROOT]);
});

const failingFetch = (code: string): typeof fetch =>
  (async () => {
    throw Object.assign(new TypeError("fetch failed"), { cause: Object.assign(new Error(code), { code }) });
  }) as unknown as typeof fetch;

describe("networkErrorCode", () => {
  it("digs the system/TLS error code out of fetch's 'fetch failed' wrapper", () => {
    const e = Object.assign(new TypeError("fetch failed"), {
      cause: Object.assign(new Error("x"), { code: "UNABLE_TO_VERIFY_LEAF_SIGNATURE" }),
    });
    expect(networkErrorCode(e)).toBe("UNABLE_TO_VERIFY_LEAF_SIGNATURE");
    expect(networkErrorCode(new Error("plain"))).toBeUndefined();
  });
});

describe.skipIf(!canSetCAs)("withIncompleteChainRecovery", () => {
  it("plain fetch fails against a server that omits its intermediate (the bug)", async () => {
    const err = await fetch(`${origin}/plain`).catch((e: unknown) => e);
    expect(networkErrorCode(err)).toBe("UNABLE_TO_VERIFY_LEAF_SIGNATURE");
  });

  it("downloads the missing intermediate from the leaf's AIA URL, trusts it and retries — verification stays on", async () => {
    const fetchIssuer = vi.fn(async (_url: string) => INTER_DER);
    const log = vi.fn();
    const f = withIncompleteChainRecovery(fetch, { fetchIssuer, log });
    const res = await f(`${origin}/recovered`);
    expect(res.status).toBe(200);
    expect(fetchIssuer).toHaveBeenCalledWith(AIA_URL);
    expect(hits).toContain("/recovered");
    expect(tls.getCACertificates("default").map((c) => new X509Certificate(c).fingerprint256)).toContain(INTER_FP);
    expect(log.mock.calls.flat().join("\n")).toMatch(/Test Intermediate CA/);
  });

  it("refuses an AIA download that did not issue the leaf, and rethrows the original error", async () => {
    // The root is not the leaf's issuer: accepting it would prove nothing.
    const f = withIncompleteChainRecovery(fetch, {
      fetchIssuer: async () => new Uint8Array(new X509Certificate(ROOT).raw),
    });
    const err = await f(`${origin}/wrong-issuer`).catch((e: unknown) => e);
    expect(networkErrorCode(err)).toBe("UNABLE_TO_VERIFY_LEAF_SIGNATURE");
    expect(String((err as Error & { recovery?: string }).recovery)).toMatch(/did not issue/);
    expect(hits).not.toContain("/wrong-issuer");
  });

  it("tries the download at most once per origin", async () => {
    const fetchIssuer = vi.fn(async () => {
      throw new Error("offline");
    });
    const f = withIncompleteChainRecovery(fetch, { fetchIssuer });
    await f(`${origin}/a`).catch(() => {});
    await f(`${origin}/b`).catch(() => {});
    expect(fetchIssuer).toHaveBeenCalledTimes(1);
  });
});

describe("withIncompleteChainRecovery — other failures", () => {
  it("leaves non-TLS failures alone", async () => {
    const fetchIssuer = vi.fn();
    const f = withIncompleteChainRecovery(failingFetch("ECONNREFUSED"), { fetchIssuer });
    const err = await f("https://example.invalid/").catch((e: unknown) => e);
    expect(networkErrorCode(err)).toBe("ECONNREFUSED");
    expect(fetchIssuer).not.toHaveBeenCalled();
  });
});

describe("SapClient network failures", () => {
  const session = (): SessionData => ({
    launchpadUrl: "https://sap.example.invalid/fiori",
    createdAt: new Date().toISOString(),
    cookies: [{ name: "SAP_SESSIONID_X", value: "ok", domain: "sap.example.invalid", path: "/", httpOnly: true }],
  });

  it("an unreachable host becomes a SapNetworkError naming the code, the request and the network as the suspect", async () => {
    const err = await new SapClient(session(), { fetch: failingFetch("ENOTFOUND") })
      .getJson("/sap/bc/ui2/start_up")
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SapNetworkError);
    const e = err as SapNetworkError;
    expect(e.code).toBe("ENOTFOUND");
    expect(e.method).toBe("GET");
    expect(e.url).toContain("/sap/bc/ui2/start_up");
    expect(e.message).toMatch(/ENOTFOUND/);
    expect(e.message).toMatch(/VPN|network/i);
  });

  it("a certificate-chain failure says so and points at NODE_EXTRA_CA_CERTS, not at the VPN", async () => {
    const err = await new SapClient(session(), { fetch: failingFetch("UNABLE_TO_VERIFY_LEAF_SIGNATURE") })
      .getJson("/sap/bc/ui2/start_up")
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SapNetworkError);
    const e = err as SapNetworkError;
    expect(e.code).toBe("UNABLE_TO_VERIFY_LEAF_SIGNATURE");
    expect(e.message).toMatch(/certificate chain/i);
    expect(e.message).toMatch(/NODE_EXTRA_CA_CERTS/);
    expect(e.message).not.toMatch(/VPN/);
  });
});

describe("MCP session_status when SAP cannot be reached", () => {
  it("reports kind 'network' with the real error code instead of a bare 'fetch failed'", async () => {
    const { mkdtempSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { createServer: createNetServer } = await import("node:net");
    const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
    const { InMemoryTransport } = await import("@modelcontextprotocol/sdk/inMemory.js");
    const { SessionStore } = await import("../src/auth/session-store.js");
    const { createMcpServer } = await import("../src/mcp/server.js");
    const { fakeSession } = await import("./fixtures/fake-xflow.js");

    // A port that was free a moment ago: connection refused.
    const probe = createNetServer();
    await new Promise<void>((r) => probe.listen(0, "127.0.0.1", r));
    const port = (probe.address() as AddressInfo).port;
    await new Promise((r) => probe.close(r));
    const base = `http://127.0.0.1:${port}`;

    const dir = mkdtempSync(join(tmpdir(), "xflow-net-"));
    const sessionFile = join(dir, "session.json");
    await new SessionStore(sessionFile).save(fakeSession(base));
    const server = createMcpServer({
      env: {
        XFLOW_LAUNCHPAD_URL: `${base}/fiori/shells/abap/FioriLaunchpad.html#Shell-home`,
        XFLOW_SESSION_FILE: sessionFile,
        XFLOW_PROFILE_DIR: join(dir, "profile"),
      },
      log: () => {},
    });
    const [ct, st] = InMemoryTransport.createLinkedPair();
    await server.connect(st);
    const client = new Client({ name: "test", version: "0.0.0" });
    await client.connect(ct);
    try {
      const res = (await client.callTool({ name: "session_status", arguments: {} })) as {
        content: { type: string; text?: string }[];
      };
      const body = JSON.parse(res.content[0].text ?? "{}");
      expect(body.loggedIn).toBe(false);
      expect(body.diagnostics).toMatchObject({ kind: "network", code: "ECONNREFUSED", method: "GET" });
      expect(body.reason).toMatch(/Could not reach 127\.0\.0\.1:\d+ \(ECONNREFUSED\)/);
    } finally {
      await client.close();
    }
  });
});

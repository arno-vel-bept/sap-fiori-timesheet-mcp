/**
 * The Claude Desktop bundle (build/*.mcpb), unpacked once by helpers/global-setup.ts and launched
 * the way Desktop does it: `server.mcp_config.command` + `args` with `${__dirname}` replaced by
 * the unpack dir, and `env` built from `user_config`. Desktop passes no XFLOW_SESSION_FILE /
 * XFLOW_PROFILE_DIR, so the server uses its defaults under HOME (a throwaway one here).
 *
 *   pnpm build:mcpb && pnpm test:e2e test/e2e/mcpb.test.ts
 */

import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { gates } from "./helpers/gates.js";
import { connect, type McpSession, type SignedInWorld, signedInWorld, why } from "./helpers/harness.js";
import { mcpbManifest, mcpbTarget } from "./helpers/targets.js";

describe.skipIf(!gates().mcpb)("MCPB bundle", () => {
  const dir = inject("mcpbDir");

  it("unpacks to the MCPB Node layout, with Playwright external and no browser inside", () => {
    const m = mcpbManifest()!;
    expect(m.server.mcp_config.args).toEqual(["${__dirname}/server/index.js"]);
    expect(existsSync(join(dir, "server", "index.js"))).toBe(true);
    expect(existsSync(join(dir, "node_modules", "playwright", "package.json"))).toBe(true);
    expect(existsSync(join(dir, "node_modules", "playwright-core", ".local-browsers"))).toBe(false);
  });

  // Same flows twice: Desktop hands an optional field the user left blank to the server either as
  // "" or as the literal, unexpanded `${user_config.X}` (issue #8).
  describe.each(["literal", "empty"] as const)("launched like Claude Desktop, blank optional fields as %s", (blank) => {
    let world: SignedInWorld;
    let s: McpSession;
    beforeAll(async () => {
      world = await signedInWorld();
      // Only the required field is filled in; email, password and sap_client are left blank, language keeps its default.
      const target = mcpbTarget({ launchpad_url: world.sap.launchpadUrl }, blank)!;
      if (blank === "literal")
        expect(target.env).toMatchObject({
          XFLOW_SAP_CLIENT: "${user_config.sap_client}",
          XFLOW_EMAIL: "${user_config.email}",
        });
      else expect(target.env).toMatchObject({ XFLOW_SAP_CLIENT: "", XFLOW_EMAIL: "" });
      s = await connect(target, world.env);
    });
    afterAll(async () => {
      await s?.close();
      await world?.close();
    });

    it("lists exactly the tools declared in manifest.json", async () => {
      const declared = mcpbManifest()!
        .tools.map((t) => t.name)
        .sort();
      expect((await s.toolNames()).sort()).toEqual(declared);
    });

    it("read flow: session_status, then std_days for a month", async () => {
      const st = await s.call("session_status");
      expect(st.json(), why(s, st)).toMatchObject({ loggedIn: true, method: "cached", user: { id: "8765432" } });
      const d = await s.call("std_days", { from: "2026-09-01", to: "2026-09-30" });
      expect(d.isError, why(s, d)).toBe(false);
      expect(d.json<unknown[]>()).toHaveLength(22);
    });

    it("write flow: dry run books nothing, then std_fill books and std_entries shows it", async () => {
      const before = world.sap.state.entries.length;
      const dry = await s.call("std_fill_open", {
        from: "2026-09-07",
        to: "2026-09-08",
        item: { attendanceType: "0077" },
        dryRun: true,
      });
      expect(dry.json(), why(s, dry)).toMatchObject({
        dryRun: true,
        days: [
          { date: "2026-09-07", hours: 8 },
          { date: "2026-09-08", hours: 8 },
        ],
      });
      expect(world.sap.state.entries).toHaveLength(before);

      const fill = await s.call("std_fill", {
        dates: ["2026-09-07", "2026-09-08"],
        item: { attendanceType: "0077" },
        hours: 8,
      });
      expect(fill.isError, why(s, fill)).toBe(false);
      const counters = fill.json<{ counter: string }[]>().map((x) => x.counter);
      const entries = (await s.call("std_entries", { from: "2026-09-07", to: "2026-09-08" })).json<
        { counter: string; attendanceType?: { code: string } }[]
      >();
      expect(entries.map((e) => e.counter).sort()).toEqual(counters.sort());
      expect(entries.every((e) => e.attendanceType?.code === "0077")).toBe(true);
    });

    it("no blank user_config value leaks into a request (issue #8)", () => {
      expect(world.sap.requests.length).toBeGreaterThan(0);
      for (const r of world.sap.requests) {
        expect(r.path, r.path).not.toMatch(/sap-client/);
        expect(decodeURIComponent(r.path), r.path).not.toMatch(/\$\{/);
      }
    });

    it("the default language from user_config reaches SAP", () => {
      expect(
        world.sap.requests.some(
          (r) =>
            /sap-language=EN/.test(r.path) ||
            r.headers["accept-language"] === "EN" ||
            r.headers["sap-language"] === "EN",
        ),
      ).toBe(true);
    });
  });

  describe("with an SAP client configured", () => {
    let world: SignedInWorld;
    let s: McpSession;
    beforeAll(async () => {
      world = await signedInWorld();
      s = await connect(mcpbTarget({ launchpad_url: world.sap.launchpadUrl, sap_client: "006" })!, world.env);
    });
    afterAll(async () => {
      await s?.close();
      await world?.close();
    });

    it("pins sap-client on the requests", async () => {
      const st = await s.call("session_status");
      expect(st.json(), why(s, st)).toMatchObject({ loggedIn: true });
      expect((await s.call("std_info")).isError).toBe(false);
      expect(
        world.sap.requests
          .filter((r) => r.path.includes("/sap/opu/odata/"))
          .every((r) => /[?&]sap-client=006\b/.test(r.path)),
      ).toBe(true);
    });
  });

  // KNOWN PRODUCT BUG: on a machine without Playwright's Chromium, the first login_start (or
  // sso_login) in the .mcpb downloads the browser (~150 MB) inside the tool call and blocks past
  // the host's call timeout, so the first sign-in fails even though the download later succeeds.
  // Not exercised here: it needs an empty browser cache and a real download in CI.
  it.todo("first login_start on a machine without Chromium answers before the call timeout");
});

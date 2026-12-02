import { X509Certificate } from "node:crypto";
import { isIP } from "node:net";
import tls from "node:tls";

/**
 * Recovery from servers that send an incomplete certificate chain (the leaf without its
 * intermediate). Browsers and curl repair this themselves by downloading the issuer from the
 * leaf's AIA "CA Issuers" URL; Node's fetch does not, and fails with a bare "fetch failed"
 * (cause UNABLE_TO_VERIFY_LEAF_SIGNATURE). xflow.bearingpoint.com served such a chain in 2026-12.
 *
 * Verification is never relaxed: the downloaded certificate is only accepted when it really
 * signed the leaf, and it is added to the CA list Node builds chains from, so the retried
 * connection is fully verified and must still end at a trusted root.
 */

/** Errors meaning "the server's chain is missing a link", the case AIA completion can fix. */
const INCOMPLETE_CHAIN_CODES = new Set(["UNABLE_TO_VERIFY_LEAF_SIGNATURE", "UNABLE_TO_GET_ISSUER_CERT_LOCALLY"]);

/** The system/TLS error code behind a fetch failure (`TypeError: fetch failed` → `cause.code`). */
export function networkErrorCode(e: unknown): string | undefined {
  for (let cur: unknown = e, depth = 0; cur && depth < 5; depth++) {
    const code = (cur as { code?: unknown }).code;
    if (typeof code === "string") return code;
    cur = (cur as { cause?: unknown }).cause;
  }
  return undefined;
}

/** Whether a code is a certificate-verification failure (as opposed to DNS, refused, timeout…). */
export function isCertificateErrorCode(code: string | undefined): boolean {
  return !!code && /CERT|SIGNATURE|ISSUER/.test(code);
}

export interface ChainRecoveryDeps {
  /** Downloads the issuer certificate (DER or PEM) from an AIA URL. */
  fetchIssuer?: (url: string) => Promise<Uint8Array>;
  /** Reads the server's leaf certificate without trusting the connection (nothing is sent on it). */
  peerCertificate?: (host: string, port: number) => Promise<X509Certificate>;
  log?: (message: string) => void;
}

const TIMEOUT_MS = 10_000;

async function defaultFetchIssuer(url: string): Promise<Uint8Array> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

function defaultPeerCertificate(host: string, port: number): Promise<X509Certificate> {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({
      host,
      port,
      ...(isIP(host) ? {} : { servername: host }),
      // Only to *read* the certificate the server presents; the socket is closed right after
      // the handshake and no request goes over it.
      rejectUnauthorized: false,
      timeout: TIMEOUT_MS,
    });
    socket.once("secureConnect", () => {
      const cert = socket.getPeerX509Certificate();
      socket.destroy();
      cert ? resolve(cert) : reject(new Error("the server presented no certificate"));
    });
    socket.once("timeout", () => socket.destroy(new Error(`TLS handshake with ${host}:${port} timed out`)));
    socket.once("error", reject);
  });
}

function canTrustAtRuntime(): boolean {
  return typeof tls.setDefaultCACertificates === "function" && typeof tls.getCACertificates === "function";
}

/** Fetches, checks and trusts the missing issuer of `origin`'s leaf. Resolves to null on success, else why not. */
async function completeChain(origin: URL, deps: ChainRecoveryDeps): Promise<string | null> {
  if (!canTrustAtRuntime()) {
    return `Node ${process.version} cannot add CA certificates at runtime (needs ≥ 22.19 or ≥ 24.5)`;
  }
  try {
    const host = origin.hostname.replace(/^\[|\]$/g, "");
    const port = Number(origin.port || 443);
    const leaf = await (deps.peerCertificate ?? defaultPeerCertificate)(host, port);
    const aia = /CA Issuers - URI:(\S+)/.exec(leaf.infoAccess ?? "")?.[1];
    if (!aia) return `the certificate of ${host} names no "CA Issuers" URL to download its issuer from`;
    if (!/^https?:\/\//i.test(aia)) return `unsupported "CA Issuers" URL ${aia}`;
    let issuer: X509Certificate;
    try {
      issuer = new X509Certificate(Buffer.from(await (deps.fetchIssuer ?? defaultFetchIssuer)(aia)));
    } catch (e) {
      return `could not download a certificate from ${aia}: ${(e as Error).message}`;
    }
    if (!issuer.ca || !leaf.checkIssued(issuer) || !leaf.verify(issuer.publicKey)) {
      return `the certificate at ${aia} (${issuer.subject.replace(/\n/g, ", ")}) did not issue the certificate of ${host}`;
    }
    tls.setDefaultCACertificates([...tls.getCACertificates("default"), issuer.toString()]);
    deps.log?.(
      `tls: ${host} sent an incomplete certificate chain; added its issuer "${issuer.subject.replace(/\n/g, ", ")}" (sha256 ${issuer.fingerprint256}) from ${aia}`,
    );
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

/**
 * Wraps a fetch so that a request failing on an incomplete certificate chain triggers one AIA
 * completion for that origin and is retried once. When completion is impossible the original
 * error is rethrown with a `recovery` property saying why.
 */
export function withIncompleteChainRecovery(fetchImpl: typeof fetch, deps: ChainRecoveryDeps = {}): typeof fetch {
  const attempts = new Map<string, Promise<string | null>>();
  return (async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    try {
      return await fetchImpl(input, init);
    } catch (e) {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.protocol !== "https:" || !INCOMPLETE_CHAIN_CODES.has(networkErrorCode(e) ?? "")) throw e;
      let attempt = attempts.get(url.origin);
      const first = !attempt;
      if (!attempt) {
        attempt = completeChain(url, deps);
        attempts.set(url.origin, attempt);
      }
      const failure = await attempt;
      if (failure !== null) {
        if (first) deps.log?.(`tls: could not complete the certificate chain of ${url.host}: ${failure}`);
        throw Object.assign(e as object, { recovery: failure });
      }
      return fetchImpl(input, init);
    }
  }) as typeof fetch;
}

let chainLog: (message: string) => void = (m) => process.stderr.write(`${m}\n`);
/** Where the shared fetch reports chain repairs (the MCP server routes it into its stderr log). */
export function setTlsChainLog(log: (message: string) => void): void {
  chainLog = log;
}

/**
 * The fetch every SapClient uses by default. Shared, so the chain of an origin is completed at
 * most once per process (the trusted CA list it extends is process-wide anyway).
 */
export const chainRecoveringFetch: typeof fetch = withIncompleteChainRecovery((input, init) => fetch(input, init), {
  log: (m) => chainLog(m),
});

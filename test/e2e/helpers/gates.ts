/**
 * Which e2e suites run. `vitest.e2e.config.ts` turns every CI-safe gate on unless the caller
 * set it to "0" (e.g. the macOS / Windows CI jobs only run the packed-npm suite).
 */
export const gates = () => ({
  /** `npm pack` + `npm install -g`, then drive the installed binaries. */
  packed: process.env.XFLOW_INSTALL_E2E === "1",
  /** Unpack build/*.mcpb and launch it the way Claude Desktop does. */
  mcpb: process.env.XFLOW_MCPB_E2E === "1",
  /** Tests that drive a real headless Chromium (silent SSO renewal against the fake IdP). */
  browser: process.env.XFLOW_BROWSER_E2E === "1",
});

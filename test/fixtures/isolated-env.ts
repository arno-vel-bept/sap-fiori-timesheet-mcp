/**
 * Environment for a child process (the CLI or the MCP server) spawned by a unit test.
 *
 * It keeps the parent's environment (PATH, HOME… so `pnpm exec tsx` still works) but drops every
 * inherited `XFLOW_*` variable a developer shell may carry (launchpad URL, credentials, sap-client)
 * and points the server away from anything real:
 * - no session file, so nothing is probed;
 * - a browser profile that does not exist, so no silent SSO is attempted with the developer's
 *   real `~/.config/xflow-timesheet/profile`;
 * - a launchpad on a closed local port, so even a stray request cannot reach the real tenant.
 */
export const UNREACHABLE_LAUNCHPAD_URL = "http://127.0.0.1:9/fiori/shells/abap/FioriLaunchpad.html#Shell-home";

export function isolatedEnv(extra: Record<string, string> = {}): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && !k.startsWith("XFLOW_")) env[k] = v;
  }
  return {
    ...env,
    XFLOW_SESSION_FILE: "/nonexistent/session.json",
    XFLOW_PROFILE_DIR: "/nonexistent/profile",
    XFLOW_LAUNCHPAD_URL: UNREACHABLE_LAUNCHPAD_URL,
    ...extra,
  };
}

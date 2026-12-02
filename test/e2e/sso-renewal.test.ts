/**
 * Silent SSO renewal, end to end with a real headless Chromium: sign in once with credentials
 * (which leaves a persistent browser profile behind, like on a user's machine), let the SAP
 * session expire, restart the server (Claude Desktop restarts it every launch) and check the
 * next tool call renews the session through the profile — no sign-in form, no window.
 *
 * Needs Playwright's Chromium (`pnpm exec playwright install chromium`); gated by
 * XFLOW_BROWSER_E2E=1, which `pnpm test:e2e` turns on.
 */

import { existsSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type FakeIdp, startFakeIdp } from "../fixtures/fake-idp.js";
import { gates } from "./helpers/gates.js";
import { connect, makeSandbox, type Sandbox, type ServerTarget, why } from "./helpers/harness.js";
import { mcpbTarget, repoTarget } from "./helpers/targets.js";

const USER = { email: "jane.doe@acme.example", password: "s3cret", otp: "123456" };
const BROWSER_CALL_MS = 60_000;

/** The repo build, and the bundle (which resolves its own, external Playwright). Not the npm install: its Playwright version floats. */
const targets = (): ServerTarget[] => [repoTarget(), ...(gates().mcpb ? [mcpbTarget({}, "literal")!] : [])];

describe.skipIf(!gates().browser).each(targets())("silent SSO renewal · $name", (base) => {
  let idp: FakeIdp;
  let box: Sandbox;
  let env: Record<string, string>;
  const target = (): ServerTarget => ({ ...base, env: { ...base.env, XFLOW_LAUNCHPAD_URL: idp.launchpadUrl } });

  beforeAll(async () => {
    idp = await startFakeIdp(USER);
    box = makeSandbox();
    env = box.env;
  });
  afterAll(async () => {
    await idp?.close();
    box?.dispose();
  });

  it("first sign-in with credentials + one-time code stores a session and a browser profile", async () => {
    const s = await connect(target(), env);
    try {
      expect((await s.call("session_status")).json()).toMatchObject({ loggedIn: false });
      const start = await s.call("login_start", { email: USER.email, password: USER.password }, BROWSER_CALL_MS);
      expect(start.json(), why(s, start)).toMatchObject({ state: "otp_required" });
      const done = await s.call("login_submit_otp", { code: USER.otp }, BROWSER_CALL_MS);
      expect(done.json(), why(s, done)).toMatchObject({ state: "done" });
    } finally {
      await s.close();
    }
    expect(existsSync(box.profileDir)).toBe(true);
    expect(readFileSync(box.sessionFile, "utf8")).toMatch(/"xflow_session"/);
  });

  it("after the SAP session expires, a restarted server renews it silently on the next call", async () => {
    idp.expireSapSession();
    const expiredCookie = JSON.parse(readFileSync(box.sessionFile, "utf8")).cookies.find(
      (c: { name: string }) => c.name === "xflow_session",
    ).value;
    const mark = idp.requests.length;

    const s = await connect(target(), env);
    try {
      const st = await s.call("session_status", {}, BROWSER_CALL_MS);
      expect(st.json(), why(s, st)).toMatchObject({
        loggedIn: true,
        identityRemembered: true,
        user: { id: "8765432" },
      });

      const traffic = idp.requests.slice(mark);
      expect(traffic, "went back through the identity provider").toContain("GET /idp/login");
      expect(
        traffic.filter((r) => r.startsWith("POST /idp/")),
        "no sign-in form was submitted",
      ).toEqual([]);
      expect(idp.kmsiBodies).toHaveLength(1); // only the first sign-in answered "Stay signed in?"
    } finally {
      await s.close();
    }
    const renewed = JSON.parse(readFileSync(box.sessionFile, "utf8")).cookies.find(
      (c: { name: string }) => c.name === "xflow_session",
    ).value;
    expect(renewed).not.toBe(expiredCookie);
  });

  it("when the identity provider has forgotten the browser too, tools ask for sso_login instead of opening a window", async () => {
    idp.expireSapSession();
    idp.expireIdpSession();
    const s = await connect(target(), env);
    try {
      const st = await s.call("session_status", {}, BROWSER_CALL_MS);
      expect(st.json(), why(s, st)).toMatchObject({ loggedIn: false, diagnostics: { kind: "needs_sign_in" } });
      expect(st.text).toMatch(/sso_login/);
    } finally {
      await s.close();
    }
  });
});

/**
 * Installs the package the way a teammate would — `npm pack` then `npm install -g` into a
 * temporary prefix (done once by helpers/global-setup.ts) — then drives the installed binaries
 * end to end: doctor, install-mcp, the CLI against the SAP fake, and an MCP stdio session that
 * reads and writes a timesheet.
 *
 *   pnpm test:e2e                                    (all CI-safe e2e suites)
 *   XFLOW_MCPB_E2E=0 pnpm test:e2e test/e2e/install.test.ts
 *
 * Note: `npm install -g git+<url>` is intentionally not tested/recommended here.
 * npm's global git-dependency install has a well-known issue where the package
 * ends up as a dangling symlink into a temp cache directory that npm deletes
 * right after (see npm/cli#2919 and related reports) — unrelated to this
 * package's build. The supported path is: clone, `npm install && npm run build`,
 * `npm link` (documented in the README).
 */

import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { gates } from "./helpers/gates.js";
import {
  connect,
  type McpSession,
  makeSandbox,
  type Sandbox,
  type SignedInWorld,
  seedSession,
  signedInWorld,
  why,
} from "./helpers/harness.js";
import { installedBin, packedTarget } from "./helpers/targets.js";

const execFileP = promisify(execFile);
const prefix = inject("packedPrefix");
const isWin = process.platform === "win32";

/** Run an installed binary; on Windows the .cmd shim needs a shell. Never throws: returns code + output. */
async function run(name: string, args: string[], env: Record<string, string>) {
  try {
    const r = await execFileP(installedBin(prefix, name), args, { env, shell: isWin, timeout: 60_000 });
    return { code: 0, stdout: r.stdout, stderr: r.stderr };
  } catch (e) {
    const err = e as { code?: number; stdout?: string; stderr?: string };
    return {
      code: typeof err.code === "number" ? err.code : 1,
      stdout: err.stdout ?? "",
      stderr: err.stderr ?? String(e),
    };
  }
}

function claudeDesktopConfig(home: string): string {
  if (process.platform === "darwin")
    return join(home, "Library", "Application Support", "Claude", "claude_desktop_config.json");
  if (isWin) return join(home, "AppData", "Roaming", "Claude", "claude_desktop_config.json");
  return join(home, ".config", "Claude", "claude_desktop_config.json");
}

describe.skipIf(!gates().packed)("npm pack + npm install -g", () => {
  describe("fresh machine, nothing configured", () => {
    let box: Sandbox;
    beforeAll(() => {
      box = makeSandbox();
    });
    afterAll(() => box.dispose());

    it("installs all three binaries", () => {
      for (const b of ["xflow-timesheet", "xflow-timesheet-mcp", "sap-fiori-timesheet-mcp"])
        expect(existsSync(installedBin(prefix, b)), b).toBe(true);
    });

    it("doctor runs and reports that there is no session yet", async () => {
      const r = await run("xflow-timesheet", ["doctor"], box.env);
      expect(r.stdout, r.stderr).toMatch(/Node/);
      expect(r.stdout).toMatch(/no session/);
    });

    it("install-mcp registers the installed server in Claude Desktop's config", async () => {
      const r = await run("xflow-timesheet", ["install-mcp", "--client", "claude-desktop"], box.env);
      expect(r.code, r.stderr).toBe(0);
      expect(r.stdout).toMatch(/Added "xflow-timesheet"/);
      const cfg = JSON.parse(readFileSync(claudeDesktopConfig(box.home), "utf8"));
      const entry = cfg.mcpServers["xflow-timesheet"];
      expect([entry.command, ...entry.args].join(" ")).toMatch(/xflow-timesheet-mcp/);
    });

    it("the MCP server starts with no session and says it is not logged in", async () => {
      const s = await connect(packedTarget()!, box.env);
      try {
        expect(await s.toolNames()).toContain("std_fill");
        const st = await s.call("session_status");
        expect(st.json(), why(s, st)).toMatchObject({ loggedIn: false });
      } finally {
        await s.close();
      }
    });
  });

  describe("signed in, against the SAP fake", () => {
    let world: SignedInWorld;
    let s: McpSession;
    beforeAll(async () => {
      world = await signedInWorld();
      s = await connect(packedTarget()!, world.env);
    });
    afterAll(async () => {
      await s?.close();
      await world?.close();
    });

    it("CLI: whoami uses the stored session", async () => {
      const r = await run("xflow-timesheet", ["whoami"], world.env);
      expect(r.code, r.stderr).toBe(0);
      expect(r.stdout).toMatch(/8765432/);
    });

    it("MCP read flow: session_status, then std_days for a month", async () => {
      const st = await s.call("session_status");
      expect(st.json(), why(s, st)).toMatchObject({ loggedIn: true, user: { id: "8765432" } });
      const d = await s.call("std_days", { from: "2026-09-01", to: "2026-09-30" });
      expect(d.isError, why(s, d)).toBe(false);
      const days = d.json<{ date: string; filled: boolean }[]>();
      expect(days).toHaveLength(22);
      expect(days.find((x) => x.date === "2026-09-01")?.filled).toBe(true);
      expect(days.find((x) => x.date === "2026-09-03")?.filled).toBe(false);
    });

    it("MCP write flow: preview, book with std_fill, and std_entries shows it", async () => {
      const before = world.sap.state.entries.length;
      const preview = await s.call("std_set", {
        dates: ["2026-09-03", "2026-09-04"],
        item: { order: "900140", attendanceType: "0081" },
        hours: 8,
        dryRun: true,
      });
      expect(preview.json(), why(s, preview)).toMatchObject({
        dryRun: true,
        toRemove: [],
        toCreate: [
          { date: "2026-09-03", hours: 8 },
          { date: "2026-09-04", hours: 8 },
        ],
      });
      expect(world.sap.state.entries).toHaveLength(before);

      const fill = await s.call("std_fill", {
        dates: ["2026-09-03", "2026-09-04"],
        item: { order: "900140", attendanceType: "0081" },
        hours: 8,
        shortText: "e2e",
      });
      expect(fill.isError, why(s, fill)).toBe(false);
      const created = fill.json<{ ok: boolean; counter: string }[]>();
      expect(created.every((x) => x.ok)).toBe(true);

      const entries = (await s.call("std_entries", { from: "2026-09-03", to: "2026-09-04" })).json<
        { counter: string; hours: number; order?: { code: string }; shortText?: string }[]
      >();
      expect(entries.map((e) => e.counter).sort()).toEqual(created.map((c) => c.counter).sort());
      for (const e of entries) expect(e).toMatchObject({ hours: 8, order: { code: "900140" }, shortText: "e2e" });
    });
  });

  describe("CLI and MCP share the stored session file", () => {
    let box: Sandbox;
    beforeAll(() => {
      box = makeSandbox();
    });
    afterAll(() => box.dispose());

    it("a session written to the default location is picked up by doctor", async () => {
      seedSession(box.sessionFile, "http://127.0.0.1:9");
      const r = await run("xflow-timesheet", ["doctor"], box.env);
      expect(r.stdout).toContain(box.sessionFile);
      expect(r.stdout).not.toMatch(/no session/);
    });
  });
});

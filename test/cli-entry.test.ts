import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { isolatedEnv } from "./fixtures/isolated-env.js";

const execFileAsync = promisify(execFile);
// On Windows `pnpm` is a `.cmd` shim, which execFile/spawn will not run without a shell.
const run = (cmd: string, args: string[], opts: Parameters<typeof execFileAsync>[2] = {}) =>
  execFileAsync(cmd, args, { cwd: process.cwd(), env: isolatedEnv(), shell: process.platform === "win32", ...opts });

describe("CLI entry point", () => {
  it("prints usage when executed as a script (pnpm cli --help)", async () => {
    const { stdout } = await run("pnpm", ["exec", "tsx", "src/cli/run.ts", "--help"], { cwd: process.cwd() });
    expect(stdout).toMatch(/Usage: xflow-timesheet/);
    expect(stdout).toMatch(/login/);
  });

  it("prints the package version", async () => {
    const { stdout } = await run("pnpm", ["exec", "tsx", "src/cli/run.ts", "--version"], { cwd: process.cwd() });
    expect(String(stdout).trim()).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("reports a missing session with exit code 1", async () => {
    const failure = await run("pnpm", [
      "exec",
      "tsx",
      "src/cli/run.ts",
      "session",
      "status",
      "--session-file",
      "/nonexistent/s.json",
    ]).catch((e: { code: number; stdout: string }) => e);
    expect(failure).toMatchObject({ code: 1, stdout: expect.stringMatching(/no session/i) });
    // Looked at the test's own (missing) profile, never the developer's real one.
    expect(String((failure as { stdout: string }).stdout)).not.toContain(join(homedir(), ".config", "xflow-timesheet"));
  });
});

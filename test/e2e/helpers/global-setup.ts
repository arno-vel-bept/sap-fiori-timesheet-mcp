/**
 * Prepares the shipped artifacts once per e2e run and hands their locations to the test files:
 *
 *   repo     `pnpm build` output, run through the package's own launcher (bin/xflow-timesheet-mcp.js)
 *   packed   `npm pack` + `npm install -g --prefix <tmp>`        (XFLOW_INSTALL_E2E=1)
 *   mcpb     build/*.mcpb, unpacked like Claude Desktop does    (XFLOW_MCPB_E2E=1)
 *
 * A gated artifact that cannot be prepared fails the run instead of silently skipping its tests.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { TestProject } from "vitest/node";
import { gates } from "./gates.js";

declare module "vitest" {
  export interface ProvidedContext {
    repoRoot: string;
    /** `npm install -g` prefix holding the packed package, or "" when the packed suite is off. */
    packedPrefix: string;
    /** The .mcpb file under test, or "" when the MCPB suite is off. */
    mcpbFile: string;
    /** Where that .mcpb was unpacked, or "". */
    mcpbDir: string;
  }
}

const root = resolve(import.meta.dirname, "..", "..", "..");
const isWin = process.platform === "win32";
/** vitest runs under pnpm, which exports npm_config_* that would leak into the npm we drive here. */
export const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^npm_/i.test(k))) as Record<string, string>;

function sh(cmd: string, args: string[], opts: { cwd?: string } = {}): string {
  const started = Date.now();
  // .cmd shims (npm on Windows) need a shell since Node's CVE-2024-27980 fix.
  const out = execFileSync(cmd, args, { cwd: opts.cwd ?? root, env: cleanEnv(), encoding: "utf8", shell: isWin, stdio: ["ignore", "pipe", "inherit"] });
  process.stderr.write(`e2e setup: ${cmd} ${args.join(" ")} (${((Date.now() - started) / 1000).toFixed(1)}s)\n`);
  return out;
}

export default function setup(project: TestProject) {
  const cleanup: string[] = [];
  const g = gates();

  // The repo launcher runs dist/: build it from the current sources.
  sh("node", ["scripts/build.mjs"]);

  let packedPrefix = "";
  if (g.packed) {
    const dir = mkdtempSync(join(tmpdir(), "xflow-e2e-pack-"));
    cleanup.push(dir);
    const tgz = join(dir, sh("npm", ["pack", "--silent", "--pack-destination", dir]).trim().split(/\r?\n/).pop()!);
    packedPrefix = join(dir, "prefix");
    sh("npm", ["install", "-g", "--no-audit", "--no-fund", "--prefix", packedPrefix, tgz]);
  }

  let mcpbFile = "";
  let mcpbDir = "";
  if (g.mcpb) {
    const find = () => (existsSync(join(root, "build")) ? readdirSync(join(root, "build")).filter((f) => f.endsWith(".mcpb")) : []);
    let found = find();
    if (found.length === 0) {
      if (process.env.CI) throw new Error("XFLOW_MCPB_E2E=1 but no build/*.mcpb: run `pnpm build:mcpb` first");
      sh("node", ["scripts/build-mcpb.mjs"]);
      found = find();
    }
    if (found.length !== 1) throw new Error(`expected exactly one build/*.mcpb, found: ${found.join(", ") || "none"}`);
    mcpbFile = join(root, "build", found[0]);
    mcpbDir = mkdtempSync(join(tmpdir(), "xflow-e2e-mcpb-"));
    cleanup.push(mcpbDir);
    const mcpb = join(root, "node_modules", ".bin", isWin ? "mcpb.cmd" : "mcpb");
    sh(mcpb, ["unpack", mcpbFile, mcpbDir]);
  }

  project.provide("repoRoot", root);
  project.provide("packedPrefix", packedPrefix);
  project.provide("mcpbFile", mcpbFile);
  project.provide("mcpbDir", mcpbDir);

  return () => {
    for (const d of cleanup) rmSync(d, { recursive: true, force: true, maxRetries: 3 });
  };
}

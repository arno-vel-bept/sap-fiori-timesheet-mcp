/** The shipped servers available in this run, as a host would launch each of them. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inject } from "vitest";
import type { ServerTarget } from "./harness.js";

const isWin = process.platform === "win32";

/** `pnpm build` output through the package's own launcher script. */
export function repoTarget(): ServerTarget {
  const root = inject("repoRoot");
  return { name: "repo build", command: process.execPath, args: [join(root, "bin", "xflow-timesheet-mcp.js")] };
}

/** Path of a binary installed by `npm install -g --prefix <prefix>` (Windows puts .cmd shims in the prefix itself). */
export function installedBin(prefix: string, name: string): string {
  return isWin ? join(prefix, `${name}.cmd`) : join(prefix, "bin", name);
}

export function packedTarget(): ServerTarget | undefined {
  const prefix = inject("packedPrefix");
  return prefix ? { name: "npm-installed", command: installedBin(prefix, "xflow-timesheet-mcp"), args: [] } : undefined;
}

export interface McpbManifest {
  name: string;
  version: string;
  server: { mcp_config: { command: string; args: string[]; env?: Record<string, string> } };
  user_config?: Record<string, { default?: string; required?: boolean }>;
  tools: { name: string }[];
}

export function mcpbManifest(): McpbManifest | undefined {
  const dir = inject("mcpbDir");
  return dir ? (JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as McpbManifest) : undefined;
}

/**
 * Launch spec for the unpacked bundle, built from its manifest the way Claude Desktop does:
 * `${__dirname}` becomes the unpack dir, and each `${user_config.X}` in `env` becomes the user's
 * value. A field the user left blank is passed as `blank` — Desktop sends either "" or the
 * literal, unexpanded placeholder depending on version, so tests exercise both.
 */
export function mcpbTarget(
  userConfig: Record<string, string | undefined> = {},
  blank: "literal" | "empty" = "literal",
): ServerTarget | undefined {
  const dir = inject("mcpbDir");
  const m = mcpbManifest();
  if (!dir || !m) return undefined;
  const sub = (s: string) => s.replaceAll("${__dirname}", dir);
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(m.server.mcp_config.env ?? {})) {
    env[k] = v.replace(/\$\{user_config\.([^}]+)\}/g, (whole, key: string) => {
      const given = userConfig[key] ?? m.user_config?.[key]?.default;
      if (given !== undefined && given !== "") return given;
      return blank === "literal" ? whole : "";
    });
  }
  const command = m.server.mcp_config.command === "node" ? process.execPath : m.server.mcp_config.command;
  return { name: `mcpb (blank=${blank})`, command, args: m.server.mcp_config.args.map(sub), cwd: dir, env };
}

/** Every server target this run prepared (the repo build always; packed / mcpb when gated on). */
export function allTargets(): ServerTarget[] {
  return [repoTarget(), packedTarget(), mcpbTarget()].filter((t): t is ServerTarget => Boolean(t));
}

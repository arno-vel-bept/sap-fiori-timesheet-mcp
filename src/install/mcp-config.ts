import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const CLIENTS = ["claude-code", "claude-desktop", "cursor", "vscode", "opencode"] as const;
export type McpClient = (typeof CLIENTS)[number];

export interface ServerEntry {
  command: string;
  args: string[];
  env?: Record<string, string>;
}

/** Where each client keeps its user-level MCP configuration. */
export function clientConfigPath(
  client: McpClient,
  ctx: { home?: string; platform?: NodeJS.Platform; appData?: string; xdgConfigHome?: string } = {},
): string {
  const home = ctx.home ?? homedir();
  const platform = ctx.platform ?? process.platform;
  const appData = ctx.appData ?? process.env.APPDATA ?? join(home, "AppData", "Roaming");
  const xdgConfig = (ctx.xdgConfigHome ?? process.env.XDG_CONFIG_HOME) || join(home, ".config");
  const userDir = (app: string) => {
    if (platform === "darwin") return join(home, "Library", "Application Support", app);
    if (platform === "win32") return join(appData, app);
    return join(xdgConfig, app);
  };
  switch (client) {
    case "claude-code":
      return join(home, ".claude.json");
    case "claude-desktop":
      return join(userDir("Claude"), "claude_desktop_config.json");
    case "cursor":
      return join(home, ".cursor", "mcp.json");
    case "vscode":
      return join(userDir("Code"), "User", "mcp.json");
    case "opencode":
      // opencode uses the XDG config dir on every platform, macOS and Windows included.
      return join(xdgConfig, "opencode", "opencode.json");
  }
}

/**
 * The entry to register. A globally installed binary is used directly; a `.js`
 * path (repo checkout) is run through node so the shebang is not needed.
 */
export function mcpServerEntry(opts: {
  binPath: string;
  nodePath?: string;
  env?: Record<string, string>;
}): ServerEntry {
  const entry: ServerEntry = opts.binPath.endsWith(".js")
    ? { command: opts.nodePath ?? process.execPath, args: [opts.binPath] }
    : { command: opts.binPath, args: [] };
  if (opts.env && Object.keys(opts.env).length) entry.env = opts.env;
  return entry;
}

/**
 * The entry to register when the package is published to npm: runs it via
 * `npx -y <name>@<version>` with no local install, the way most MCP servers
 * (e.g. @playwright/mcp) are configured.
 */
export function npxServerEntry(opts: {
  packageName: string;
  version?: string;
  env?: Record<string, string>;
}): ServerEntry {
  const entry: ServerEntry = { command: "npx", args: ["-y", `${opts.packageName}@${opts.version ?? "latest"}`] };
  if (opts.env && Object.keys(opts.env).length) entry.env = opts.env;
  return entry;
}

const OPENCODE_SCHEMA = "https://opencode.ai/config.json";

/** The key under which each client keeps its server map. */
function serversKey(client: McpClient): string {
  if (client === "vscode") return "servers";
  if (client === "opencode") return "mcp";
  return "mcpServers";
}

/** The servers registered in a client's config object (empty when there are none). */
export function registeredServers(config: unknown, client: McpClient): Record<string, unknown> {
  if (!config || typeof config !== "object") return {};
  const servers = (config as Record<string, unknown>)[serversKey(client)];
  return servers && typeof servers === "object" ? (servers as Record<string, unknown>) : {};
}

/** The entry in the client's own shape: VS Code adds a type, opencode wants a command array and `environment`. */
function clientEntry(entry: ServerEntry, client: McpClient): Record<string, unknown> {
  if (client === "vscode") return { type: "stdio", ...entry };
  if (client === "opencode") {
    return {
      type: "local",
      command: [entry.command, ...entry.args],
      enabled: true,
      ...(entry.env ? { environment: entry.env } : {}),
    };
  }
  return { ...entry };
}

/**
 * Adds/replaces the server in the client's config object without touching other keys:
 * `mcpServers` (Claude, Cursor), `servers` (VS Code) or `mcp` (opencode, which also gets its
 * `$schema` when the file has none).
 */
export function mergeMcpConfig(
  existing: unknown,
  name: string,
  entry: ServerEntry,
  client: McpClient,
): Record<string, unknown> {
  const base: Record<string, unknown> =
    existing && typeof existing === "object" ? { ...(existing as Record<string, unknown>) } : {};
  if (client === "opencode" && !("$schema" in base)) {
    return mergeMcpConfig({ $schema: OPENCODE_SCHEMA, ...base }, name, entry, client);
  }
  const key = serversKey(client);
  base[key] = { ...registeredServers(base, client), [name]: clientEntry(entry, client) };
  return base;
}

/** Writes the merged config (keeping a .bak of the previous file). Refuses to clobber unparsable files. */
export function writeMcpConfig(
  file: string,
  name: string,
  entry: ServerEntry,
  client: McpClient,
): { created: boolean; config: Record<string, unknown> } {
  let existing: unknown;
  const created = !existsSync(file);
  if (!created) {
    const raw = readFileSync(file, "utf8");
    try {
      existing = raw.trim() ? JSON.parse(raw) : {};
    } catch {
      throw new Error(`${file} is not valid JSON; fix it (or pass --print and add the entry by hand).`);
    }
    copyFileSync(file, `${file}.bak`);
  }
  const config = mergeMcpConfig(existing, name, entry, client);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`);
  return { created, config };
}

/** Human hints per client, shown after writing. */
export function afterInstallHint(client: McpClient): string {
  switch (client) {
    case "claude-code":
      return 'Restart Claude Code (or start a new session); check with "claude mcp list".';
    case "claude-desktop":
      return "Quit and reopen Claude Desktop; the tools appear under the tools icon.";
    case "cursor":
      return "Restart Cursor (or reload the window); enable the server under Settings → MCP.";
    case "vscode":
      return "Reload the VS Code window; the server shows up in the Copilot Chat tools list.";
    case "opencode":
      return 'Start a new opencode session; check with "opencode mcp list".';
  }
}

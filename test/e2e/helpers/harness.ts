/**
 * Shared plumbing for the black-box e2e suites.
 *
 * Nothing here imports from `src/`: a server is a command spawned over stdio, the SAP system
 * and the identity provider are the HTTP fakes from `test/fixtures/`, and the stored session
 * is a JSON file written where a real user's would be (`~/.config/xflow-timesheet/session.json`
 * under a throwaway HOME).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { type FakeXflow, fakeSession, startFakeXflow } from "../../fixtures/fake-xflow.js";

/** How to start one shipped server: what a host (Claude Desktop, an MCP client config) would run. */
export interface ServerCommand {
  command: string;
  args: string[];
  cwd?: string;
  /** Extra environment on top of the sandboxed base env (see `sandboxEnv`). */
  env?: Record<string, string>;
}

/** Where a server under test comes from, for test titles. */
export interface ServerTarget extends ServerCommand {
  name: string;
}

/** A throwaway HOME with the per-user locations the server and `install-mcp` write to. */
export interface Sandbox {
  home: string;
  /** Default session file location under this HOME (what the server uses with no XFLOW_SESSION_FILE). */
  sessionFile: string;
  /** Default browser profile location under this HOME. */
  profileDir: string;
  env: Record<string, string>;
  dispose(): void;
}

export function makeSandbox(prefix = "xflow-e2e-"): Sandbox {
  const home = mkdtempSync(join(tmpdir(), prefix));
  const configDir = join(home, ".config", "xflow-timesheet");
  mkdirSync(configDir, { recursive: true });
  return {
    home,
    sessionFile: join(configDir, "session.json"),
    profileDir: join(configDir, "profile"),
    env: sandboxEnv(home),
    dispose: () => rmSync(home, { recursive: true, force: true, maxRetries: 3 }),
  };
}

/**
 * The environment a spawned server gets: only what a host would pass, with every per-user
 * location redirected into `home`. `StdioClientTransport` does not merge `process.env` when an
 * `env` is given, so PATH and the OS essentials are copied explicitly; nothing XFLOW_* leaks
 * in from the developer's shell.
 */
export function sandboxEnv(home: string): Record<string, string> {
  const keep = [
    "PATH",
    "Path",
    "SystemRoot",
    "SYSTEMROOT",
    "ComSpec",
    "PATHEXT",
    "WINDIR",
    "TEMP",
    "TMP",
    "TMPDIR",
    "LANG",
    "PLAYWRIGHT_BROWSERS_PATH",
  ];
  const env: Record<string, string> = {};
  for (const k of keep) if (process.env[k]) env[k] = process.env[k]!;
  return {
    ...env,
    HOME: home,
    USERPROFILE: home,
    APPDATA: join(home, "AppData", "Roaming"),
    LOCALAPPDATA: join(home, "AppData", "Local"),
    XDG_CONFIG_HOME: join(home, ".config"),
    // Playwright falls back to a per-user cache under HOME; keep using the machine's browsers.
    ...(process.env.PLAYWRIGHT_BROWSERS_PATH ? {} : { PLAYWRIGHT_BROWSERS_PATH: defaultPlaywrightCache() }),
  };
}

function defaultPlaywrightCache(): string {
  const realHome = process.env.HOME ?? process.env.USERPROFILE ?? "";
  if (process.platform === "darwin") return join(realHome, "Library", "Caches", "ms-playwright");
  if (process.platform === "win32")
    return join(process.env.LOCALAPPDATA ?? join(realHome, "AppData", "Local"), "ms-playwright");
  return join(process.env.XDG_CACHE_HOME ?? join(realHome, ".cache"), "ms-playwright");
}

/** Write a stored SAP session the fake accepts, exactly where the server will look for it. */
export function seedSession(sessionFile: string, baseUrl: string): void {
  writeFileSync(sessionFile, JSON.stringify(fakeSession(baseUrl), null, 2), { mode: 0o600 });
}

/** A fake xflow with a valid stored session in a fresh sandbox: the "already signed in" world. */
export interface SignedInWorld {
  sap: FakeXflow;
  sandbox: Sandbox;
  /** Env pointing a server at the fake (launchpad URL only; session/profile stay at their defaults). */
  env: Record<string, string>;
  close(): Promise<void>;
}

export async function signedInWorld(seed: Parameters<typeof startFakeXflow>[0] = {}): Promise<SignedInWorld> {
  const sap = await startFakeXflow(seed);
  const sandbox = makeSandbox();
  seedSession(sandbox.sessionFile, sap.baseUrl);
  return {
    sap,
    sandbox,
    env: { ...sandbox.env, XFLOW_LAUNCHPAD_URL: sap.launchpadUrl },
    close: async () => {
      await sap.close();
      sandbox.dispose();
    },
  };
}

export interface ToolCall {
  isError: boolean;
  text: string;
  json<T = any>(): T;
}

export interface McpSession {
  client: Client;
  call(name: string, args?: Record<string, unknown>, timeoutMs?: number): Promise<ToolCall>;
  toolNames(): Promise<string[]>;
  /** Everything the server wrote to stderr so far (its log). */
  stderr(): string;
  close(): Promise<void>;
}

/**
 * Spawn a server over stdio and connect an MCP client to it. `env` is used as-is (merged over
 * the command's own `env`), so build it from `sandboxEnv`.
 */
export async function connect(
  cmd: ServerCommand,
  env: Record<string, string>,
  { callTimeoutMs = 30_000 } = {},
): Promise<McpSession> {
  const transport = new StdioClientTransport({
    command: cmd.command,
    args: cmd.args,
    cwd: cmd.cwd,
    env: { ...env, ...(cmd.env ?? {}) },
    stderr: "pipe",
  });
  let log = "";
  transport.stderr?.on("data", (c: Buffer) => (log += c.toString()));
  const client = new Client({ name: "xflow-e2e", version: "0" });
  try {
    await client.connect(transport);
  } catch (e) {
    throw new Error(
      `server did not start (${cmd.command} ${cmd.args.join(" ")}): ${(e as Error).message}\n--- stderr ---\n${log}`,
    );
  }
  return {
    client,
    stderr: () => log,
    toolNames: async () => (await client.listTools()).tools.map((t) => t.name),
    call: async (name, args = {}, timeoutMs = callTimeoutMs) => {
      const res = (await client.callTool({ name, arguments: args }, undefined, { timeout: timeoutMs })) as {
        content: { type: string; text?: string }[];
        isError?: boolean;
      };
      const text = res.content.find((c) => c.type === "text")?.text ?? "";
      return {
        isError: Boolean(res.isError),
        text,
        json: () => {
          try {
            return JSON.parse(text);
          } catch {
            throw new Error(`${name} did not return JSON: ${text}\n--- server stderr ---\n${log}`);
          }
        },
      };
    },
    close: () => client.close(),
  };
}

/** Assert-friendly message: the tool output plus the server log, for CI failures. */
export const why = (s: McpSession, r: ToolCall) => `${r.text}\n--- server stderr ---\n${s.stderr()}`;

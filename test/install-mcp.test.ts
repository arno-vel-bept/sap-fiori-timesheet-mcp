import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { runCli } from "../src/cli/main.js";
import {
  CLIENTS,
  clientConfigPath,
  mcpServerEntry,
  mergeMcpConfig,
  npxServerEntry,
  registeredServers,
  writeMcpConfig,
} from "../src/install/mcp-config.js";

describe("MCP install helpers", () => {
  it("knows the config file of each supported client", () => {
    const home = "/Users/me";
    expect(clientConfigPath("claude-desktop", { home, platform: "darwin" })).toBe(
      join(home, "Library/Application Support/Claude/claude_desktop_config.json"),
    );
    expect(
      clientConfigPath("claude-desktop", {
        home: "C:\\Users\\me",
        platform: "win32",
        appData: "C:\\Users\\me\\AppData\\Roaming",
      }),
    ).toMatch(/AppData[\\/]Roaming[\\/]Claude[\\/]claude_desktop_config\.json$/);
    expect(clientConfigPath("claude-code", { home, platform: "darwin" })).toBe(join(home, ".claude.json"));
    expect(clientConfigPath("cursor", { home, platform: "darwin" })).toBe(join(home, ".cursor/mcp.json"));
    expect(clientConfigPath("vscode", { home, platform: "darwin" })).toBe(
      join(home, "Library/Application Support/Code/User/mcp.json"),
    );
    expect(CLIENTS).toEqual(["claude-code", "claude-desktop", "cursor", "vscode", "opencode"]);
  });

  it("puts the opencode config under the XDG config dir on every platform", () => {
    expect(clientConfigPath("opencode", { home: "/Users/me", platform: "darwin", xdgConfigHome: "" })).toBe(
      join("/Users/me", ".config/opencode/opencode.json"),
    );
    expect(clientConfigPath("opencode", { home: "C:\\Users\\me", platform: "win32", xdgConfigHome: "" })).toMatch(
      /\.config[\\/]opencode[\\/]opencode\.json$/,
    );
    expect(clientConfigPath("opencode", { home: "/home/me", platform: "linux", xdgConfigHome: "/xdg" })).toBe(
      join("/xdg", "opencode/opencode.json"),
    );
  });

  it("builds a server entry that runs the installed binary (or node + dist for a checkout)", () => {
    expect(mcpServerEntry({ binPath: "/usr/local/bin/xflow-timesheet-mcp" })).toEqual({
      command: "/usr/local/bin/xflow-timesheet-mcp",
      args: [],
    });
    expect(mcpServerEntry({ binPath: "/repo/bin/xflow-timesheet-mcp.js", nodePath: "/usr/bin/node" })).toEqual({
      command: "/usr/bin/node",
      args: ["/repo/bin/xflow-timesheet-mcp.js"],
    });
    expect(mcpServerEntry({ binPath: "/x", env: { XFLOW_SESSION_FILE: "/s.json" } })).toMatchObject({
      env: { XFLOW_SESSION_FILE: "/s.json" },
    });
  });

  it("builds a server entry that runs the package via npx (no local install needed)", () => {
    expect(npxServerEntry({ packageName: "sap-fiori-timesheet-mcp" })).toEqual({
      command: "npx",
      args: ["-y", "sap-fiori-timesheet-mcp@latest"],
    });
    expect(npxServerEntry({ packageName: "sap-fiori-timesheet-mcp", version: "1.2.3" })).toEqual({
      command: "npx",
      args: ["-y", "sap-fiori-timesheet-mcp@1.2.3"],
    });
    expect(npxServerEntry({ packageName: "x", env: { XFLOW_SESSION_FILE: "/s.json" } })).toMatchObject({
      env: { XFLOW_SESSION_FILE: "/s.json" },
    });
  });

  it("merges into mcpServers (Claude / Cursor) or servers (VS Code) without touching other keys, idempotently", () => {
    const entry = { command: "xflow-timesheet-mcp", args: [] };
    const merged = mergeMcpConfig(
      { other: 1, mcpServers: { foo: { command: "foo" } } },
      "xflow-timesheet",
      entry,
      "cursor",
    );
    expect(merged).toEqual({ other: 1, mcpServers: { foo: { command: "foo" }, "xflow-timesheet": entry } });
    expect(mergeMcpConfig(merged, "xflow-timesheet", entry, "cursor")).toEqual(merged);
    expect(mergeMcpConfig({}, "xflow-timesheet", entry, "vscode")).toEqual({
      servers: { "xflow-timesheet": { type: "stdio", ...entry } },
    });
    expect(mergeMcpConfig(undefined, "xflow-timesheet", entry, "claude-code")).toEqual({
      mcpServers: { "xflow-timesheet": entry },
    });
  });

  it("merges into opencode's mcp map as a local server with a command array and environment", () => {
    const entry = { command: "npx", args: ["-y", "sap-fiori-timesheet-mcp@latest"], env: { A: "1" } };
    const merged = mergeMcpConfig(
      { $schema: "https://opencode.ai/config.json", theme: "x", mcp: { foo: { type: "remote", url: "u" } } },
      "xflow-timesheet",
      entry,
      "opencode",
    );
    expect(merged).toEqual({
      $schema: "https://opencode.ai/config.json",
      theme: "x",
      mcp: {
        foo: { type: "remote", url: "u" },
        "xflow-timesheet": {
          type: "local",
          command: ["npx", "-y", "sap-fiori-timesheet-mcp@latest"],
          enabled: true,
          environment: { A: "1" },
        },
      },
    });
    expect(mergeMcpConfig(merged, "xflow-timesheet", entry, "opencode")).toEqual(merged);
    expect(mergeMcpConfig({}, "xflow-timesheet", { command: "/bin/x", args: [] }, "opencode")).toEqual({
      $schema: "https://opencode.ai/config.json",
      mcp: { "xflow-timesheet": { type: "local", command: ["/bin/x"], enabled: true } },
    });
  });

  it("reads the registered servers back from each client's config shape", () => {
    expect(registeredServers({ mcpServers: { a: {} } }, "cursor")).toEqual({ a: {} });
    expect(registeredServers({ servers: { b: {} } }, "vscode")).toEqual({ b: {} });
    expect(registeredServers({ mcp: { c: {} } }, "opencode")).toEqual({ c: {} });
    expect(registeredServers({}, "opencode")).toEqual({});
    expect(registeredServers(null, "claude-code")).toEqual({});
  });

  // OpenCode 2's own `opencode mcp add` writes `mcp.servers.<name>`; it still reads the flat
  // `mcp.<name>` of OpenCode 1, and when both hold the same name the `mcp.servers` one wins.
  it("reads opencode 2's mcp.servers map, merged with flat entries, the nested one winning", () => {
    expect(registeredServers({ mcp: { servers: { c: { v: 2 } } } }, "opencode")).toEqual({ c: { v: 2 } });
    expect(registeredServers({ mcp: { servers: { c: { v: 2 } }, c: { v: 1 }, d: {} } }, "opencode")).toEqual({
      c: { v: 2 },
      d: {},
    });
  });

  it("keeps a flat opencode server that is itself named `servers` as a server, not a map", () => {
    const own = { type: "local", command: ["foo"], enabled: true };
    const remote = { type: "remote", url: "https://example.test/mcp" };
    expect(registeredServers({ mcp: { servers: own } }, "opencode")).toEqual({ servers: own });
    expect(registeredServers({ mcp: { servers: remote } }, "opencode")).toEqual({ servers: remote });
    const entry = { command: "x", args: [] };
    expect(mergeMcpConfig({ $schema: "s", mcp: { servers: own } }, "xflow-timesheet", entry, "opencode")).toEqual({
      $schema: "s",
      mcp: { servers: own, "xflow-timesheet": { type: "local", command: ["x"], enabled: true } },
    });
  });

  it("writes into opencode 2's mcp.servers map when the file already uses it", () => {
    const entry = { command: "npx", args: ["-y", "sap-fiori-timesheet-mcp@latest"], env: { A: "1" } };
    const existing = {
      $schema: "https://opencode.ai/config.json",
      mcp: {
        servers: {
          "xflow-timesheet": { type: "local", command: ["npx", "-y", "sap-fiori-timesheet-mcp@0.5.3"] },
          foo: { type: "remote", url: "u" },
        },
        // a stale flat duplicate that OpenCode 2 would ignore anyway
        "xflow-timesheet": { type: "local", command: ["old"], enabled: true },
        bar: { type: "local", command: ["bar"], enabled: true },
      },
    };
    const merged = mergeMcpConfig(existing, "xflow-timesheet", entry, "opencode");
    expect(merged).toEqual({
      $schema: "https://opencode.ai/config.json",
      mcp: {
        servers: {
          "xflow-timesheet": {
            type: "local",
            command: ["npx", "-y", "sap-fiori-timesheet-mcp@latest"],
            enabled: true,
            environment: { A: "1" },
          },
          foo: { type: "remote", url: "u" },
        },
        bar: { type: "local", command: ["bar"], enabled: true },
      },
    });
    expect(mergeMcpConfig(merged, "xflow-timesheet", entry, "opencode")).toEqual(merged);
  });

  it("writes the config file, creating it or preserving existing content", () => {
    const dir = mkdtempSync(join(tmpdir(), "xflow-install-"));
    const file = join(dir, "nested", "mcp.json");
    const res = writeMcpConfig(file, "xflow-timesheet", { command: "x", args: [] }, "cursor");
    expect(res.created).toBe(true);
    expect(JSON.parse(readFileSync(file, "utf8")).mcpServers["xflow-timesheet"].command).toBe("x");
    writeFileSync(file, JSON.stringify({ mcpServers: { keep: { command: "k" } }, theme: "dark" }));
    const res2 = writeMcpConfig(file, "xflow-timesheet", { command: "y", args: [] }, "cursor");
    expect(res2.created).toBe(false);
    const j = JSON.parse(readFileSync(file, "utf8"));
    expect(j.theme).toBe("dark");
    expect(j.mcpServers.keep.command).toBe("k");
    expect(j.mcpServers["xflow-timesheet"].command).toBe("y");
    expect(existsSync(`${file}.bak`)).toBe(true);
  });

  it("refuses to overwrite a config file that is not valid JSON", () => {
    const dir = mkdtempSync(join(tmpdir(), "xflow-install-"));
    const file = join(dir, "mcp.json");
    writeFileSync(file, "{ not json");
    expect(() => writeMcpConfig(file, "xflow-timesheet", { command: "x", args: [] }, "cursor")).toThrow(
      /not valid JSON/,
    );
  });
});

async function cli(args: string[], env: Record<string, string> = {}, cwd?: string) {
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  let out = "";
  let err = "";
  stdout.on("data", (c) => (out += c.toString()));
  stderr.on("data", (c) => (err += c.toString()));
  const code = await runCli(args, { env, cwd, stdin: new PassThrough(), stdout, stderr });
  return { code, out, err };
}

describe("xflow-timesheet install-mcp", () => {
  it("--npx uses npx in the generated entry instead of a local binary path (published-package usage)", async () => {
    const r = await cli(["install-mcp", "--client", "claude-desktop", "--npx", "--print"]);
    expect(r.code, r.err).toBe(0);
    const cfg = JSON.parse(r.out);
    expect(cfg.mcpServers["xflow-timesheet"]).toEqual({
      command: "npx",
      args: ["-y", "sap-fiori-timesheet-mcp@latest"],
    });
  });

  it("--print shows the JSON snippet for a client without writing anything", async () => {
    const r = await cli(["install-mcp", "--client", "claude-desktop", "--print"]);
    expect(r.code, r.err).toBe(0);
    expect(r.out).toContain('"mcpServers"');
    expect(r.out).toContain('"xflow-timesheet"');
    expect(r.out).toMatch(/xflow-timesheet-mcp/);
  });

  it("--config-path writes the entry into the given file and reports it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "xflow-install-"));
    const file = join(dir, "mcp.json");
    const r = await cli(["install-mcp", "--client", "cursor", "--config-path", file]);
    expect(r.code, r.err).toBe(0);
    expect(r.out).toMatch(/Added "xflow-timesheet"/);
    expect(r.out).toContain(file);
    expect(JSON.parse(readFileSync(file, "utf8")).mcpServers["xflow-timesheet"]).toBeDefined();
    expect(r.out).toMatch(/restart/i);
  });

  it("--client opencode prints an opencode.json mcp block", async () => {
    const r = await cli(["install-mcp", "--client", "opencode", "--npx", "--print"]);
    expect(r.code, r.err).toBe(0);
    expect(JSON.parse(r.out).mcp["xflow-timesheet"]).toEqual({
      type: "local",
      command: ["npx", "-y", "sap-fiori-timesheet-mcp@latest"],
      enabled: true,
    });
  });

  it("--client opencode --print warns on stderr about a file that already uses mcp.servers", async () => {
    const r = await cli(["install-mcp", "--client", "opencode", "--npx", "--print"]);
    expect(r.code, r.err).toBe(0);
    expect(r.err).toMatch(/mcp\.servers/);
    // stdout stays pure JSON so it can be piped
    expect(() => JSON.parse(r.out)).not.toThrow();
  });

  it("--client opencode writes the entry and points at opencode mcp list", async () => {
    const dir = mkdtempSync(join(tmpdir(), "xflow-install-"));
    const file = join(dir, "opencode.json");
    writeFileSync(file, JSON.stringify({ model: "m" }));
    const r = await cli(["install-mcp", "--client", "opencode", "--config-path", file]);
    expect(r.code, r.err).toBe(0);
    const j = JSON.parse(readFileSync(file, "utf8"));
    expect(j.model).toBe("m");
    expect(j.mcp["xflow-timesheet"].type).toBe("local");
    expect(r.out).toContain("opencode mcp list");
  });

  it("rejects an unknown client", async () => {
    const r = await cli(["install-mcp", "--client", "emacs", "--print"]);
    expect(r.code).not.toBe(0);
    expect(r.err).toMatch(/claude-code|claude-desktop|cursor|vscode/);
  });
});

describe("xflow-timesheet doctor", () => {
  /**
   * doctor runs in-process, and resolveConfig builds the default profile path from os.homedir(),
   * which a HOME in this env does not move. Every doctor run therefore gets its own profile dir,
   * config dir and working folder, so none of them reads the developer's real ones.
   */
  function doctor(dir: string, extra: Record<string, string> = {}, cwd: string = dir) {
    return cli(
      ["doctor"],
      {
        XFLOW_SESSION_FILE: join(dir, "none.json"),
        XFLOW_PROFILE_DIR: join(dir, "profile"),
        HOME: dir,
        XDG_CONFIG_HOME: join(dir, ".config"),
        ...extra,
      },
      cwd,
    );
  }

  const realConfigDir = join(homedir(), ".config", "xflow-timesheet");

  it("reports node, session, browser and MCP config status", async () => {
    const dir = mkdtempSync(join(tmpdir(), "xflow-doctor-"));
    const r = await doctor(dir);
    expect([0, 1]).toContain(r.code);
    expect(r.out).toMatch(/Node/);
    expect(r.out).toMatch(/Session.*(no session|missing)/i);
    expect(r.out).toMatch(/Browser/);
    expect(r.out).toMatch(/MCP/);
  });

  it("never looks at the developer's real session or browser profile", async () => {
    const dir = mkdtempSync(join(tmpdir(), "xflow-doctor-"));
    const r = await doctor(dir);
    expect(r.out).toContain(join(dir, "profile"));
    expect(r.out).not.toContain(realConfigDir);
  });

  it("sees an opencode registration in ~/.config/opencode/opencode.json", async () => {
    const dir = mkdtempSync(join(tmpdir(), "xflow-doctor-"));
    const file = join(dir, ".config", "opencode", "opencode.json");
    writeMcpConfig(file, "xflow-timesheet", { command: "x", args: [] }, "opencode");
    const r = await doctor(dir);
    expect(r.out).toMatch(/MCP opencode\s+registered in/);
  });

  it("sees a registration written by opencode 2's own `opencode mcp add` (mcp.servers)", async () => {
    const dir = mkdtempSync(join(tmpdir(), "xflow-doctor-"));
    const file = join(dir, ".config", "opencode", "opencode.json");
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(
      file,
      JSON.stringify({
        mcp: {
          servers: {
            "xflow-timesheet": { type: "local", command: ["npx", "-y", "sap-fiori-timesheet-mcp@latest"] },
          },
        },
      }),
    );
    const r = await doctor(dir);
    expect(r.out).toMatch(/MCP opencode\s+registered in/);
  });

  it("sees a per-project opencode registration (`opencode mcp add` without --global) in the git repo", async () => {
    const dir = mkdtempSync(join(tmpdir(), "xflow-doctor-"));
    const repo = join(dir, "repo");
    mkdirSync(join(repo, ".git"), { recursive: true });
    mkdirSync(join(repo, "sub", "deeper"), { recursive: true });
    const file = join(repo, "opencode.json");
    writeFileSync(
      file,
      JSON.stringify({ mcp: { servers: { "xflow-timesheet": { type: "local", command: ["npx", "-y", "x"] } } } }),
    );
    const r = await doctor(dir, {}, join(repo, "sub", "deeper"));
    expect(r.out).toMatch(/MCP opencode\s+not configured/);
    expect(r.out).toContain(`MCP opencode repo  registered in ${file}`);
  });

  it("reports a repo opencode.json that does not register the server", async () => {
    const dir = mkdtempSync(join(tmpdir(), "xflow-doctor-"));
    mkdirSync(join(dir, ".git"));
    writeFileSync(join(dir, "opencode.json"), JSON.stringify({ model: "m" }));
    const r = await doctor(dir);
    expect(r.out).toMatch(/MCP opencode repo\s+not registered/);
  });

  it("shows no repo row outside a git repo, or when the repo has no opencode.json", async () => {
    const outside = mkdtempSync(join(tmpdir(), "xflow-doctor-"));
    writeFileSync(join(outside, "opencode.json"), JSON.stringify({ mcp: { "xflow-timesheet": {} } }));
    expect((await doctor(outside)).out).not.toMatch(/MCP opencode repo/);
    const repo = mkdtempSync(join(tmpdir(), "xflow-doctor-"));
    mkdirSync(join(repo, ".git"));
    expect((await doctor(repo)).out).not.toMatch(/MCP opencode repo/);
  });
});

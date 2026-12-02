import { homedir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { describe, expect, it } from "vitest";
import { isolatedEnv } from "./fixtures/isolated-env.js";

describe("MCP stdio entry point", () => {
  it("starts over stdio (pnpm mcp) and lists tools", async () => {
    const transport = new StdioClientTransport({
      command: "pnpm",
      args: ["exec", "tsx", "src/mcp/run.ts"],
      cwd: process.cwd(),
      env: isolatedEnv(),
      stderr: "pipe",
    });
    let stderr = "";
    transport.stderr?.setEncoding("utf8");
    transport.stderr?.on("data", (d: string) => (stderr += d));
    const client = new Client({ name: "smoke", version: "0" });
    try {
      await client.connect(transport);
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name)).toContain("std_fill");

      // A unit test must never reach the real tenant or the developer's real browser profile:
      // session_status below would otherwise run a real headless silent SSO. Checked on the
      // startup line *before* that call, so a leak fails here without touching either.
      const startup = stderr.split("\n").find((l) => l.includes("starting: launchpad")) ?? "";
      expect(startup, `no startup line on stderr: ${stderr}`).not.toBe("");
      expect(startup).not.toContain("xflow.bearingpoint.com");
      expect(startup).not.toContain(join(homedir(), ".config", "xflow-timesheet"));

      const status = (await client.callTool({ name: "session_status", arguments: {} })) as {
        content: { text?: string }[];
      };
      expect(JSON.parse(status.content[0].text!)).toMatchObject({ loggedIn: false, identityRemembered: false });
      expect(stderr).not.toMatch(/remembers this browser|Launchpad reached/);
    } finally {
      await client.close();
    }
  });
});

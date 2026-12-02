/**
 * Public contract snapshots.
 *
 * What an agent or a script sees of this package: the MCP tool names, descriptions and input
 * schemas, the server instructions, and the CLI's help text for every command. Refactors must not
 * change any of it by accident, so each one is pinned to a file under `test/__contract__/`.
 *
 * A diff here is a change to the public interface. If it is intended, regenerate the snapshots with
 * `pnpm vitest run test/contract.test.ts -u` and review the files in the same commit.
 */

import { PassThrough } from "node:stream";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { runCli } from "../src/cli/main.js";
import { createMcpServer } from "../src/mcp/server.js";
import { UNREACHABLE_LAUNCHPAD_URL } from "./fixtures/isolated-env.js";

describe("MCP contract", () => {
  let client: Client;

  beforeAll(async () => {
    // No session and no SAP server: listing tools must not touch either.
    const server = createMcpServer({
      env: {
        XFLOW_SESSION_FILE: "/nonexistent/session.json",
        XFLOW_PROFILE_DIR: "/nonexistent/profile",
        XFLOW_LAUNCHPAD_URL: UNREACHABLE_LAUNCHPAD_URL,
      },
      log: () => {},
    });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    client = new Client({ name: "contract", version: "0.0.0" });
    await client.connect(clientTransport);
  });
  afterAll(async () => {
    await client.close();
  });

  it("keeps the tool list, descriptions and input schemas", async () => {
    const { tools } = await client.listTools();
    const contract = [...tools]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(({ name, title, description, inputSchema, annotations }) => ({
        name,
        title,
        description,
        inputSchema,
        annotations,
      }));
    await expect(`${JSON.stringify(contract, null, 2)}\n`).toMatchFileSnapshot("__contract__/mcp-tools.json");
  });

  it("keeps the server instructions", async () => {
    await expect(`${client.getInstructions()}\n`).toMatchFileSnapshot("__contract__/mcp-instructions.txt");
  });
});

describe("CLI contract", () => {
  // Commander wraps and colours help for a terminal. Pin the plain 80-column layout it uses
  // when stdout is not a TTY, so the snapshot does not depend on where the tests run.
  const isTTY = Object.getOwnPropertyDescriptor(process.stdout, "isTTY");
  beforeAll(() => {
    vi.stubEnv("NO_COLOR", "1");
    vi.stubEnv("FORCE_COLOR", undefined);
    Object.defineProperty(process.stdout, "isTTY", { value: false, configurable: true });
  });
  afterAll(() => {
    vi.unstubAllEnvs();
    if (isTTY) Object.defineProperty(process.stdout, "isTTY", isTTY);
    else delete (process.stdout as { isTTY?: boolean }).isTTY;
  });

  /** Runs `xflow-timesheet <args> --help` in process and returns what it printed. */
  async function help(args: string[]): Promise<string> {
    const stdout = new PassThrough();
    const chunks: Buffer[] = [];
    stdout.on("data", (c: Buffer) => chunks.push(c));
    await runCli([...args, "--help"], {
      env: {
        XFLOW_SESSION_FILE: "/nonexistent/session.json",
        XFLOW_PROFILE_DIR: "/nonexistent/profile",
        XFLOW_LAUNCHPAD_URL: UNREACHABLE_LAUNCHPAD_URL,
      },
      stdin: new PassThrough(),
      stdout,
      stderr: new PassThrough(),
    });
    return Buffer.concat(chunks).toString("utf8");
  }

  /** Subcommand names listed under "Commands:" in a help text (skipping commander's own `help`). */
  function subcommands(text: string): string[] {
    const section = text.split(/^Commands:$/m)[1];
    if (!section) return [];
    return [...section.matchAll(/^ {2}(\S+)/gm)].map((m) => m[1]).filter((name) => name !== "help");
  }

  it("keeps the help text of every command", async () => {
    const pages: string[] = [];
    const visit = async (path: string[]) => {
      const text = await help(path);
      pages.push(`$ xflow-timesheet ${[...path, "--help"].join(" ")}\n${text}`);
      for (const sub of subcommands(text)) await visit([...path, sub]);
    };
    await visit([]);
    expect(pages.length).toBeGreaterThan(5);
    await expect(pages.join("\n")).toMatchFileSnapshot("__contract__/cli-help.txt");
  });
});

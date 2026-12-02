// The assistants ("harnesses") the tool can be set up in, in the order the site shows them.
// Marks come from simple-icons (CC0) and Starlight's own icon set; they live in
// src/assets/clients/ so the sidebar CSS (custom.css) and <ClientIcon> share one copy.
import claude from "../assets/clients/claude.svg?raw";
import claudeCode from "../assets/clients/claude-code.svg?raw";
import cursor from "../assets/clients/cursor.svg?raw";
import opencode from "../assets/clients/opencode.svg?raw";
import terminal from "../assets/clients/terminal.svg?raw";
import vscode from "../assets/clients/vscode.svg?raw";

export interface Client {
  id: ClientId;
  name: string;
  /** Path below the site base, without leading slash. */
  page: string;
  /** One line under the name on cards. */
  blurb: string;
  svg: string;
  /** Brand colour, or undefined to follow the text colour (monochrome marks). */
  color?: string;
  badge?: string;
}

export type ClientId = "claude-desktop" | "claude-code" | "cursor" | "vscode" | "opencode" | "terminal";

export const clients: Client[] = [
  {
    id: "claude-desktop",
    name: "Claude Desktop",
    page: "install/claude-desktop/",
    blurb: "One-click install. No terminal needed.",
    svg: claude,
    color: "#D97757",
    badge: "Easiest",
  },
  {
    id: "claude-code",
    name: "Claude Code",
    page: "install/claude-code/",
    blurb: "One command, available in every project.",
    svg: claudeCode,
    color: "#D97757",
  },
  { id: "cursor", name: "Cursor", page: "install/cursor/", blurb: "Add it to Cursor's MCP settings.", svg: cursor },
  {
    id: "vscode",
    name: "VS Code",
    page: "install/vscode/",
    blurb: "Use it from GitHub Copilot's agent mode.",
    svg: vscode,
    color: "#0A84D0",
  },
  { id: "opencode", name: "OpenCode", page: "install/opencode/", blurb: "One command in your terminal.", svg: opencode },
  {
    id: "terminal",
    name: "Terminal",
    page: "install/cli/",
    blurb: "The xflow-timesheet command, for scripts too.",
    svg: terminal,
  },
];

export const clientById = (id: ClientId): Client => {
  const c = clients.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown client ${id}`);
  return c;
};

export const withBase = (page: string): string => `${import.meta.env.BASE_URL.replace(/\/$/, "")}/${page}`;

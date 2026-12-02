// @ts-check
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import starlightLinksValidator from "starlight-links-validator";

// The site is published with GitHub Pages under the repository name, so it is served from a
// sub-path (`base`). Internal links in the content are therefore written base-absolute
// (`/sap-fiori-timesheet-mcp/...`), the same form Starlight emits for its own navigation, so
// they resolve correctly regardless of whether the current URL has a trailing slash. If the
// base changes, update it here and in the content links (see website/README.md).
const BASE = "/sap-fiori-timesheet-mcp";

/** Sidebar entry for an assistant's setup page; the class shows its logo (see custom.css). */
const client = (slug, label, id, badge) => ({ slug, label, badge, attrs: { class: `client-link client-${id}` } });

export default defineConfig({
  site: "https://arno-vel-bept.github.io",
  base: BASE,
  integrations: [
    starlight({
      title: "SAP Fiori Timesheet",
      description: "Fill in SAP Fiori timesheets by asking your AI assistant, or from the terminal.",
      logo: { src: "./src/assets/logo.svg" },
      favicon: "/favicon.svg",
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp" }],
      editLink: { baseUrl: "https://github.com/arno-vel-bept/sap-fiori-timesheet-mcp/edit/main/website/" },
      customCss: ["./src/styles/custom.css"],
      // Internal links are base-absolute; forbid relative ones so the base is never dropped.
      plugins: [starlightLinksValidator({ errorOnRelativeLinks: true })],
      sidebar: [
        {
          label: "Get started",
          items: [
            { slug: "start/what-it-does", label: "What it is" },
            { slug: "start/first-timesheet-claude-desktop", label: "Your first timesheet" },
            { slug: "start/first-timesheet-cli", label: "Your first timesheet (terminal)" },
          ],
        },
        {
          label: "Set up your assistant",
          items: [
            client("install/claude-desktop", "Claude Desktop", "claude-desktop", { text: "Easiest", variant: "success" }),
            client("install/claude-code", "Claude Code", "claude-code"),
            client("install/cursor", "Cursor", "cursor"),
            client("install/vscode", "VS Code", "vscode"),
            client("install/opencode", "OpenCode", "opencode"),
            client("install/cli", "Terminal (CLI)", "terminal"),
            { slug: "install/other-mcp-clients", label: "Other MCP clients" },
            { slug: "install/other-sap-systems", label: "Another SAP system" },
          ],
        },
        {
          label: "Everyday tasks",
          items: [
            { slug: "how-to/sign-in", label: "Sign in and out" },
            { slug: "how-to/see-missing-days", label: "See what's missing" },
            { slug: "how-to/book-days", label: "Book, change, delete" },
            { slug: "how-to/fill-open-period", label: "Fill the rest of the month" },
            { slug: "how-to/apply-staffing", label: "Book your staffing plan" },
            { slug: "how-to/favorites", label: "Use favorites" },
            { slug: "how-to/check-jobcodes", label: "Check booked jobcodes" },
            { slug: "how-to/troubleshoot", label: "Troubleshooting" },
          ],
        },
        {
          label: "Several projects a day",
          items: [
            { slug: "how-to/several-projects-per-day", label: "Split days across projects" },
            { slug: "how-to/project-proportions", label: "See each project's share" },
            { slug: "how-to/balance-proportions", label: "Rebalance to a target split" },
          ],
        },
        {
          label: "Reference",
          collapsed: true,
          items: [
            { slug: "reference/cli", label: "CLI commands" },
            { slug: "reference/mcp-tools", label: "MCP tools" },
            { slug: "reference/configuration", label: "Settings and variables" },
            { slug: "reference/jobcodes", label: "Jobcodes and codes" },
            { slug: "reference/files-and-exit-codes", label: "Files and exit codes" },
          ],
        },
        {
          label: "How it works",
          collapsed: true,
          items: [
            { slug: "explanation/timesheet-concepts", label: "Timesheet concepts" },
            { slug: "explanation/how-authentication-works", label: "How sign-in works" },
            { slug: "explanation/security", label: "Security" },
            { slug: "explanation/supported-today", label: "What's supported" },
          ],
        },
        {
          label: "For contributors",
          collapsed: true,
          items: [
            { slug: "explanation/architecture", label: "Architecture" },
            { slug: "reference/sap-odata", label: "SAP OData services" },
            { slug: "reference/testing", label: "Testing" },
            { slug: "reference/releases", label: "Releases" },
          ],
        },
      ],
    }),
  ],
});

# Documentation site

The user documentation of `sap-fiori-timesheet-mcp`, built with [Astro Starlight](https://starlight.astro.build/)
and organised along [Diátaxis](https://diataxis.fr/): tutorials (`start/`), how-to guides (`install/`, `how-to/`),
reference (`reference/`) and explanation (`explanation/`). Published to GitHub Pages by
`.github/workflows/docs.yml` at <https://arno-vel-bept.github.io/sap-fiori-timesheet-mcp/>.

```bash
pnpm --dir website install
pnpm --dir website dev       # http://localhost:4321/sap-fiori-timesheet-mcp/
pnpm --dir website build     # also validates every internal link (starlight-links-validator)
```

Conventions:

- The site is in English, French and German. English pages live at the root of `src/content/docs/` (served
  without a prefix); their French and German twins live under `fr/` and `de/`, file for file. **Every change to an
  English page goes with the same change to both twins**: `pnpm build` fails when a page is missing in a language
  or links across languages. Terminology, typography and the rest of the workflow are in
  [`TRANSLATING.md`](TRANSLATING.md).
- Pages live in `src/content/docs/`; the sidebar order is fixed in `astro.config.mjs`, with each label's French and
  German `translations` next to it.
- Internal links are written **base-absolute**, including the `base` segment
  (`/sap-fiori-timesheet-mcp/reference/cli/`), the same form Starlight emits for its own navigation. This is
  required because the site is served from a GitHub Pages sub-path: relative links (`../../reference/cli/`)
  silently drop the base and 404 whenever a page is viewed without a trailing slash, which `astro preview` and
  GitHub Pages both allow. `starlightLinksValidator({ errorOnRelativeLinks: true })` fails the build on any
  relative internal link, and on any broken one. Translated pages link with their language prefix
  (`/sap-fiori-timesheet-mcp/fr/reference/cli/`). If `base` ever changes, update it in `astro.config.mjs` and in
  the content links (a find-and-replace of the old base string).
- The folders still follow Diátaxis, but the reader never sees those words: sidebar groups and labels are
  task-oriented and set in `astro.config.mjs` (short `label`s; page titles can stay descriptive).
- How-to pages show what to *ask* first. Blockquotes render as chat bubbles (every blockquote is a prompt), and
  the raw MCP tool call goes in a collapsed `<details class="under-the-hood">` block below the prompts.
- Assistants ("clients") are listed once in `src/components/clients.ts` (card texts in `src/content/i18n/*.json`), with their marks in
  `src/assets/clients/` (simple-icons, CC0, plus Starlight's VS Code icon). `<ClientGrid>`, `<ClientHeader>` and
  the sidebar icons (`client(...)` in `astro.config.mjs` + `.client-*` in `custom.css`) all read from there. To add
  an assistant: add its SVG, an entry in `clients.ts` and its blurb in each `src/content/i18n/*.json`, a
  `.client-<id>` rule in `custom.css`, a setup page under `install/`, `fr/install/` and `de/install/`, and a
  `client(...)` sidebar entry. Use each product's own casing (Claude Code, VS Code, OpenCode).
- `cookie` is a direct dependency on purpose: Astro's prerender entry imports it as an external, and without a
  copy in `website/node_modules` Node walks up into the repository's own `node_modules`, where the MCP SDK's
  Express dependency provides an old CommonJS `cookie` that breaks the build.

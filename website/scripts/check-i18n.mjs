// Fails when the French or German docs drift from the English source (see website/TRANSLATING.md):
//   - every English page must exist under fr/ and de/, and no translated page may lack an English source;
//   - a translated page must link to pages of its own language, including in frontmatter (the hero
//     actions), which the links validator does not see;
//   - fixed English UI wordings must not be left untranslated.
// Run by `pnpm build` before `astro build`; the links validator then checks every link and anchor.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const DOCS = fileURLToPath(new URL("../src/content/docs/", import.meta.url));
const BASE = "/sap-fiori-timesheet-mcp/";
const LOCALES = ["fr", "de"];
/** English wordings that must never survive in a translated page. */
const LEFTOVERS = [
  "<summary>Under the hood</summary>",
  'label="Ask your assistant"',
  'time="About',
  'needs="Node.js 20 or newer',
  "Prefer to edit the configuration file?",
];

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : /\.mdx?$/.test(e.name) ? [join(dir, e.name)] : [],
  );

const all = walk(DOCS).map((f) => relative(DOCS, f));
const english = new Set(all.filter((f) => !LOCALES.some((l) => f.startsWith(`${l}/`))));
const errors = [];

for (const locale of LOCALES) {
  const translated = new Set(all.filter((f) => f.startsWith(`${locale}/`)).map((f) => f.slice(locale.length + 1)));
  for (const f of english) if (!translated.has(f)) errors.push(`${locale}/${f}: missing translation of ${f}`);
  for (const f of translated) if (!english.has(f)) errors.push(`${locale}/${f}: no English source ${f}`);

  for (const f of translated) {
    const text = readFileSync(join(DOCS, locale, f), "utf8");
    text.split("\n").forEach((line, i) => {
      const where = `${locale}/${f}:${i + 1}`;
      for (let at = line.indexOf(BASE); at !== -1; at = line.indexOf(BASE, at + 1)) {
        // Site links only: skip external URLs that merely contain the repository name
        // (github.com/<owner>/sap-fiori-timesheet-mcp/…, <owner>.github.io/sap-fiori-timesheet-mcp/…).
        const external = at > 0 && /[\w.-]/.test(line[at - 1]);
        if (!external && !line.startsWith(`${locale}/`, at + BASE.length)) {
          errors.push(`${where}: link to another language: ${line.slice(at, at + 70)}`);
        }
      }
      for (const s of LEFTOVERS) if (line.includes(s)) errors.push(`${where}: untranslated "${s}"`);
    });
  }
}

if (errors.length) {
  console.error(`check-i18n: ${errors.length} problem(s)\n  ${errors.join("\n  ")}`);
  process.exit(1);
}
console.log(`check-i18n: ${english.size} pages, each in en, ${LOCALES.join(", ")}`);

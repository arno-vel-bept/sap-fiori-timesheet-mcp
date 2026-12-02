#!/usr/bin/env node
/**
 * Fail fast when the version files disagree.
 *
 *   node scripts/check-versions.mjs
 *
 * The version lives in four places that release-please bumps together (see
 * release-please-config.json): package.json, manifest.json (the MCPB manifest),
 * src/version.ts (the line annotated `x-release-please-version`) and
 * .release-please-manifest.json. This reads them as plain files, with no install and no
 * TypeScript, so CI can run it before anything else. test/mcpb-manifest.test.ts checks the
 * first three again from inside the test suite.
 */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));

// release-please bumps src/version.ts through the line carrying this annotation; without it the
// release PR would leave the file behind, so a missing annotation is an error too.
const versionTsLine = read("src/version.ts")
  .split("\n")
  .find((line) => line.includes("x-release-please-version"));
if (!versionTsLine) {
  console.error(
    "check-versions: src/version.ts has no line annotated `x-release-please-version`; release-please could not bump it.",
  );
  process.exit(1);
}
const versionTs = versionTsLine.match(/"(\d+\.\d+\.\d+[^"]*)"/);

const versions = {
  "package.json": json("package.json").version,
  "manifest.json": json("manifest.json").version,
  "src/version.ts": versionTs?.[1],
  ".release-please-manifest.json": json(".release-please-manifest.json")["."],
};

const expected = versions["package.json"];
const drift = Object.entries(versions).filter(([, v]) => v !== expected);

if (drift.length > 0) {
  console.error("check-versions: version files disagree:");
  for (const [file, v] of Object.entries(versions)) {
    console.error(`  ${v === expected ? " " : "✗"} ${file.padEnd(30)} ${v ?? "(not found)"}`);
  }
  console.error("Releases bump these together; fix the odd one(s) out by hand.");
  process.exit(1);
}

console.log(`check-versions: all version files agree on ${expected}`);

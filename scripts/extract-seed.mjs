#!/usr/bin/env node
// Extract HSK 3.0 levels 1-6 plus the merged 7-9 band from
// krmanik/HSK-3.0 TSV files. Emits data/vocab.json with:
// id, simplified, pinyin, english, hsk_level.
// Expects sibling checkout of krmanik/HSK-3.0 at ../HSK-3.0.
//
// HSK 3.0 publishes 7, 8, 9 as a single "advanced" band in one TSV;
// we store those entries as hsk_level: 7 and leave it to UI to label
// the bucket "HSK 7-9".
//
// Re-runs preserve `section` tags on existing ids. Newly-extracted ids
// (e.g. HSK 4-6 on a first run) land without a section; tag them later
// with scripts/tag-sections.mjs (uses Claude Haiku — costs money).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// HSK-3.0 lives either next to the gh-pages repo or next to its parent
// (Documents/). HSK_3_DIR env var wins if set.
const CANDIDATE_DIRS = [
  process.env.HSK_3_DIR,
  path.resolve(__dirname, "..", "..", "HSK-3.0", "Scripts and data", "tsv"),
  path.resolve(
    __dirname,
    "..",
    "..",
    "..",
    "HSK-3.0",
    "Scripts and data",
    "tsv",
  ),
].filter(Boolean);
const SOURCE_DIR = CANDIDATE_DIRS.find((d) => fs.existsSync(d));
const OUT = path.resolve(__dirname, "..", "data", "vocab.json");

const LEVEL_FILES = {
  1: "HSK 1.tsv",
  2: "HSK 2.tsv",
  3: "HSK 3.tsv",
  4: "HSK 4.tsv",
  5: "HSK 5.tsv",
  6: "HSK 6.tsv",
  // Level 7 holds the merged 7/8/9 band (one TSV upstream).
  7: "HSK 7-9.tsv",
};

if (!SOURCE_DIR) {
  console.error("HSK-3.0 source dir not found. Tried:");
  for (const d of CANDIDATE_DIRS) console.error(`  ${d}`);
  console.error("Set HSK_3_DIR to override.");
  process.exit(1);
}

// krmanik TSV columns: traditional, simplified, pinyin, definition
// definition is a comma-separated English gloss list.
function splitDef(def) {
  return def
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
}

// Preserve derived fields from a prior vocab.json. `section` comes from
// tag-sections.mjs (Claude Haiku, costs money). `pos` and `classifier`
// come from enrich-vocab.mjs, `freq_rank` from spoken-frequency.mjs (free but separate runs).
// Anything we don't recognize is also carried through so nothing is lost
// to a fresh extraction.
const CORE_FIELDS = new Set([
  "id",
  "simplified",
  "pinyin",
  "english",
  "hsk_level",
]);
const priorExtras = new Map();
if (fs.existsSync(OUT)) {
  try {
    const prior = JSON.parse(fs.readFileSync(OUT, "utf8"));
    for (const v of prior) {
      const extras = {};
      for (const [k, val] of Object.entries(v)) {
        if (!CORE_FIELDS.has(k) && val !== undefined) extras[k] = val;
      }
      if (Object.keys(extras).length > 0) priorExtras.set(v.id, extras);
    }
  } catch {
    /* fresh write is fine */
  }
}

const out = [];
for (const [levelStr, file] of Object.entries(LEVEL_FILES)) {
  const level = Number(levelStr);
  const full = path.join(SOURCE_DIR, file);
  const lines = fs.readFileSync(full, "utf8").split(/\r?\n/).filter(Boolean);
  let index = 0;
  for (const line of lines) {
    const cols = line.split("\t");
    if (cols.length < 4) continue;
    const [, simplified, pinyin, definition] = cols;
    if (!simplified || !pinyin || !definition) continue;
    const english = splitDef(definition);
    if (english.length === 0) continue;
    index += 1;
    const id = `hsk3-${level}-${String(index).padStart(3, "0")}`;
    const entry = { id, simplified, pinyin, english, hsk_level: level };
    const extras = priorExtras.get(id);
    if (extras) Object.assign(entry, extras);
    out.push(entry);
  }
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");

const byLevel = {};
let untaggedSection = 0;
for (const e of out) {
  byLevel[e.hsk_level] = (byLevel[e.hsk_level] ?? 0) + 1;
  if (!e.section) untaggedSection++;
}
console.log(`Wrote ${out.length} entries to ${path.relative(process.cwd(), OUT)}`);
for (const level of Object.keys(LEVEL_FILES)) {
  console.log(`  HSK ${level}: ${byLevel[level] ?? 0}`);
}
console.log(`  untagged (no section): ${untaggedSection}`);

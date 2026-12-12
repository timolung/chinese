#!/usr/bin/env node
// Extract HSK 3.0 levels 1-3 from krmanik/HSK-3.0 TSV files.
// Emits data/vocab.json with: id, simplified, pinyin, english, hsk_level.
// Expects sibling checkout of krmanik/HSK-3.0 at ../HSK-3.0.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_DIR = path.resolve(
  __dirname,
  "..",
  "..",
  "HSK-3.0",
  "Scripts and data",
  "tsv",
);
const OUT = path.resolve(__dirname, "..", "data", "vocab.json");

const LEVEL_FILES = { 1: "HSK 1.tsv", 2: "HSK 2.tsv", 3: "HSK 3.tsv" };

if (!fs.existsSync(SOURCE_DIR)) {
  console.error(`Source dir not found: ${SOURCE_DIR}`);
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
    out.push({ id, simplified, pinyin, english, hsk_level: level });
  }
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");

const byLevel = { 1: 0, 2: 0, 3: 0 };
for (const e of out) byLevel[e.hsk_level]++;
console.log(`Wrote ${out.length} entries to ${path.relative(process.cwd(), OUT)}`);
console.log(`  HSK 1: ${byLevel[1]}`);
console.log(`  HSK 2: ${byLevel[2]}`);
console.log(`  HSK 3: ${byLevel[3]}`);

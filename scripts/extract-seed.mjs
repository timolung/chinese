#!/usr/bin/env node
// Extract HSK 3.0 levels 1-3 from drkameleon/complete-hsk-vocabulary.
// Emits data/vocab.json with only: id, simplified, pinyin, english, hsk_level.
// Keeps `frequency` on each record internally for batch ordering, but strips
// it from the committed file by default. Pass --with-frequency to keep it.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = path.resolve(
  __dirname,
  "..",
  "..",
  "complete-hsk-vocabulary",
  "complete.json",
);
const OUT = path.resolve(__dirname, "..", "data", "vocab.json");

const withFreq = process.argv.includes("--with-frequency");

if (!fs.existsSync(SOURCE)) {
  console.error(`Source not found: ${SOURCE}`);
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(SOURCE, "utf8"));

const LEVEL_TAGS = {
  "newest-1": 1,
  "newest-2": 2,
  "newest-3": 3,
};

const entries = [];
for (const w of raw) {
  const levels = Array.isArray(w.level) ? w.level : [];
  const match = levels.find((l) => l in LEVEL_TAGS);
  if (!match) continue;
  const form = w.forms?.[0];
  if (!form) continue;

  const pinyin = form.transcriptions?.pinyin;
  const english = Array.isArray(form.meanings) ? form.meanings.slice(0, 3) : [];
  if (!pinyin || english.length === 0) continue;

  entries.push({
    simplified: w.simplified,
    pinyin,
    english,
    hsk_level: LEVEL_TAGS[match],
    frequency: Number(w.frequency ?? 0),
  });
}

// Deterministic id: level then rank within level by frequency ascending.
entries.sort((a, b) => a.hsk_level - b.hsk_level || a.frequency - b.frequency);

const perLevelCounter = { 1: 0, 2: 0, 3: 0 };
const out = entries.map((e) => {
  const index = ++perLevelCounter[e.hsk_level];
  const id = `hsk3-${e.hsk_level}-${String(index).padStart(3, "0")}`;
  const base = {
    id,
    simplified: e.simplified,
    pinyin: e.pinyin,
    english: e.english,
    hsk_level: e.hsk_level,
  };
  return withFreq ? { ...base, frequency: e.frequency } : base;
});

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");

const byLevel = { 1: 0, 2: 0, 3: 0 };
for (const e of out) byLevel[e.hsk_level]++;

console.log(`Wrote ${out.length} entries to ${path.relative(process.cwd(), OUT)}`);
console.log(`  HSK 1: ${byLevel[1]}`);
console.log(`  HSK 2: ${byLevel[2]}`);
console.log(`  HSK 3: ${byLevel[3]}`);

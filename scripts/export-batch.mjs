#!/usr/bin/env node
// Dump enrichment breakdowns to a markdown file for review.
// Default dumps everything in data/enrichment.json. Pass
// --range=start:end (by hsk3 id numeric suffix) to filter.
//
// Usage:
//   node scripts/export-batch.mjs
//   node scripts/export-batch.mjs --range=hsk3-1-001:hsk3-1-150
//   node scripts/export-batch.mjs --out=review-batch1.md

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readEnrichment } from "./lib/enrichment-file.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const VOCAB = path.resolve(ROOT, "data", "vocab.json");


const rangeArg = process.argv.find((a) => a.startsWith("--range="));
const outArg = process.argv.find((a) => a.startsWith("--out="));
const OUT = outArg ? outArg.split("=")[1] : "enrichment-review.md";

const [rangeStart, rangeEnd] = rangeArg
  ? rangeArg.split("=")[1].split(":")
  : [null, null];

const vocab = JSON.parse(fs.readFileSync(VOCAB, "utf8"));
const vocabById = Object.fromEntries(vocab.map((v) => [v.id, v]));

const rows = readEnrichment();

function inRange(id) {
  if (!rangeStart) return true;
  return id >= rangeStart && id <= rangeEnd;
}

const ids = Object.keys(rows)
  .filter(inRange)
  .sort();

const lines = [];
lines.push(`# Enrichment review`);
lines.push("");
lines.push(`Generated ${new Date().toISOString()}`);
lines.push(`Entries: ${ids.length}`);
if (rangeArg) lines.push(`Range: ${rangeStart} → ${rangeEnd}`);
lines.push("");
lines.push(
  "Review each entry. Flag any component that is not visually present in the simplified glyph, any invented phonetic, or any etymology that looks forced. Prefer 'uncertain' over wrong.",
);
lines.push("");

for (const id of ids) {
  const v = vocabById[id];
  if (!v) continue;
  const bd = rows[id];
  lines.push(`## ${v.simplified} (${v.pinyin}) — ${v.english.join("; ")}`);
  lines.push(`- id: \`${id}\`  ·  HSK ${v.hsk_level}  ·  kind: ${bd.kind}`);
  if (bd.components?.length) {
    for (const c of bd.components) {
      if (c.role === "meaning") {
        lines.push(`- meaning: **${c.glyph}** = ${c.gloss}`);
      } else {
        lines.push(
          `- sound: **${c.glyph}** ≈ ${c.pinyin} (${c.match})`,
        );
      }
    }
  }
  if (bd.hook) lines.push(`- hook: ${bd.hook}`);
  if (bd.note) lines.push(`- note: ${bd.note}`);
  lines.push("");
}

fs.writeFileSync(OUT, lines.join("\n") + "\n");
console.log(`wrote ${ids.length} entries to ${OUT}`);

#!/usr/bin/env node
// Dump enrichment breakdowns to a markdown file for review.
// Default dumps whatever is currently in the enrichment sheet. Pass
// --range=start:end (by hsk3 id numeric suffix) to filter.
//
// Usage:
//   node scripts/export-batch.mjs
//   node scripts/export-batch.mjs --range=hsk3-1-001:hsk3-1-150
//   node scripts/export-batch.mjs --out=review-batch1.md
//
// Env: VITE_SHEETS_URL (read from .env.local)

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const VOCAB = path.resolve(ROOT, "data", "vocab.json");

function loadEnv() {
  const p = path.resolve(ROOT, ".env.local");
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
loadEnv();
const SHEETS_URL = process.env.VITE_SHEETS_URL;
if (!SHEETS_URL) {
  console.error("VITE_SHEETS_URL not set");
  process.exit(1);
}

const rangeArg = process.argv.find((a) => a.startsWith("--range="));
const outArg = process.argv.find((a) => a.startsWith("--out="));
const OUT = outArg ? outArg.split("=")[1] : "enrichment-review.md";

const [rangeStart, rangeEnd] = rangeArg
  ? rangeArg.split("=")[1].split(":")
  : [null, null];

const vocab = JSON.parse(fs.readFileSync(VOCAB, "utf8"));
const vocabById = Object.fromEntries(vocab.map((v) => [v.id, v]));

const resp = await fetch(`${SHEETS_URL}?action=enrichment`);
const body = await resp.json();
if (!body?.ok) {
  console.error(body?.error ?? "GET enrichment failed");
  process.exit(1);
}
const rows = body.data;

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
  let bd;
  try {
    bd = JSON.parse(rows[id].breakdown_json);
  } catch {
    continue;
  }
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

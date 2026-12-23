#!/usr/bin/env node
// Convert a TSV export of the old `enrichment` sheet
// (id, breakdown_json, updated_at) into data/enrichment.json.
// Merges over the existing file; TSV rows win.
//
// Usage: node scripts/import-enrichment-tsv.mjs <path.tsv>

import fs from "node:fs";
import { readEnrichment, writeEnrichment } from "./lib/enrichment-file.mjs";

const src = process.argv[2];
if (!src) {
  console.error("usage: import-enrichment-tsv.mjs <path.tsv>");
  process.exit(1);
}

const lines = fs.readFileSync(src, "utf8").split(/\r?\n/);
const header = lines[0].split("\t");
const idIdx = header.indexOf("id");
const bdIdx = header.indexOf("breakdown_json");
if (idIdx === -1 || bdIdx === -1) throw new Error("missing id/breakdown_json columns");

const map = readEnrichment();
let ok = 0;
let bad = 0;
for (const line of lines.slice(1)) {
  if (!line.trim()) continue;
  const cols = line.split("\t");
  const id = cols[idIdx];
  try {
    map[id] = JSON.parse(cols[bdIdx]);
    ok++;
  } catch {
    bad++;
  }
}
const total = writeEnrichment(map);
console.log(`imported ${ok} rows (${bad} unparseable); file has ${total} entries`);

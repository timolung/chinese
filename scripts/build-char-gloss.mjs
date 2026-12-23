#!/usr/bin/env node
// Pinyin + short CC-CEDICT glosses for characters that appear in vocab
// words or breakdowns but are not HSK words on their own (意, 思 …), so
// the breakdown drill-down can still open them. Local, free.
//   node scripts/build-char-gloss.mjs
// Writes data/char-gloss.json: { [char]: { pinyin, english[] } }.
//
// One simplified character can cover several dictionary entries (冬 is
// "winter" but also "drum beat", from 鼕; 体 is tǐ but also tī). The one
// used is the one that best fits how the site already uses the character:
// its reading in vocab words, its meaning in breakdowns, and what the
// words containing it mean.

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCedict } from "./lib/cedict.mjs";
import { bestEntry, characterUses } from "./lib/char-entries.mjs";
import { readEnrichment } from "./lib/enrichment-file.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(REPO_ROOT, "data", "char-gloss.json");
const vocab = JSON.parse(readFileSync(join(REPO_ROOT, "data", "vocab.json"), "utf8"));
const cedict = await loadCedict();

const standalone = new Set(vocab.filter((w) => [...w.simplified].length === 1).map((w) => w.simplified));

const uses = characterUses(vocab, readEnrichment(), cedict);
const out = {};
for (const c of [...uses.keys()].sort()) {
  if (standalone.has(c)) continue;
  const e = bestEntry(cedict.get(c) ?? [], uses.get(c));
  if (e) out[c] = { pinyin: e.pinyin, english: e.english.slice(0, 4) };
}
writeFileSync(OUT, "{\n" + Object.keys(out).map((k) => `${JSON.stringify(k)}:${JSON.stringify(out[k])}`).join(",\n") + "\n}\n");
console.log(`✓ ${Object.keys(out).length} characters → ${OUT}`);
for (const c of ["意", "思", "丷", "殳", "冬", "体"]) console.log(c, JSON.stringify(out[c]));

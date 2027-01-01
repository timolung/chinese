#!/usr/bin/env node
// How common each word is when people talk: its rank in film and TV subtitles (SUBTLEX-CH, Cai &
// Brysbaert 2010). Written text puts 发展 far before 谢谢. Local, free.
//   1. Download SUBTLEX-CH-WF.zip and unzip it:
//      https://www.ugent.be/pp/experimentele-psychologie/en/research/documents/subtlexch
//   2. node scripts/spoken-frequency.mjs <path to SUBTLEX-CH-WF>
// Writes freq_rank in data/vocab.json (1 = most common). Run it again after extract-seed.mjs.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const VOCAB = join(dirname(dirname(fileURLToPath(import.meta.url))), "data", "vocab.json");
const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/spoken-frequency.mjs <path to SUBTLEX-CH-WF>");
  process.exit(1);
}

// Two lines about the files and one of column names, then a word a line, the most common first.
const lines = new TextDecoder("gb18030").decode(readFileSync(file)).split(/\r?\n/).slice(3);
const ranks = new Map();
for (const line of lines) {
  const word = line.split("\t")[0].replaceAll('"', "").trim();
  if (word && !ranks.has(word)) ranks.set(word, ranks.size + 1);
}
if (ranks.get("的") !== 1) throw new Error("not the SUBTLEX-CH word list");

const vocab = JSON.parse(readFileSync(VOCAB, "utf8"));
// 面条儿 is there as 面条.
const rankOf = (word) => ranks.get(word) ?? (word.length > 1 ? ranks.get(word.replace(/儿$/, "")) : undefined);

const middle = new Map(); // HSK level → the rank in the middle of it
for (const level of new Set(vocab.map((v) => v.hsk_level))) {
  const all = vocab.filter((v) => v.hsk_level === level).flatMap((v) => rankOf(v.simplified) ?? []);
  middle.set(level, all.sort((a, b) => a - b)[Math.floor(all.length / 2)]);
}

const missing = [];
for (const v of vocab) {
  const rank = rankOf(v.simplified);
  if (!rank) missing.push(v.simplified);
  // Newer than the list (微信, 高铁) or cut into two words there (请进): neither early nor late.
  v.freq_rank = rank ?? middle.get(v.hsk_level);
}
writeFileSync(VOCAB, JSON.stringify(vocab, null, 2) + "\n");
console.log(`${vocab.length - missing.length} words ranked, ${missing.length} put in the middle of their level`);

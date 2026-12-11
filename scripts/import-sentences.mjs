#!/usr/bin/env node
// Match vocab entries to example sentences from no7z/hsk-sentences-audio.
// Emits data/sentences.json keyed by vocab id → single best sentence.
// Audio paths are preserved (optional usage later).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VOCAB = path.resolve(__dirname, "..", "data", "vocab.json");
const SENTENCES_SRC = path.resolve(
  __dirname,
  "..",
  "..",
  "hsk-sentences-audio",
  "dist",
  "sentences.json",
);
const OUT = path.resolve(__dirname, "..", "data", "sentences.json");

const vocab = JSON.parse(fs.readFileSync(VOCAB, "utf8"));
const sentences = JSON.parse(fs.readFileSync(SENTENCES_SRC, "utf8"));

// Build index: word → list of sentence candidates.
const byWord = new Map();
for (const s of sentences) {
  const tokens = Array.isArray(s.tokens) ? s.tokens : [];
  for (const t of tokens) {
    if (!t?.word) continue;
    if (!byWord.has(t.word)) byWord.set(t.word, []);
    byWord.get(t.word).push(s);
  }
}

// Score: sentences at or below the word's HSK level preferred; shorter preferred.
function score(sentence, wordLevel) {
  const levelPenalty =
    sentence.hsk_level > wordLevel ? (sentence.hsk_level - wordLevel) * 50 : 0;
  const len = sentence.chinese?.length ?? 999;
  return levelPenalty + len;
}

function pinyinOf(sentence) {
  if (sentence.pinyin) return sentence.pinyin;
  return (sentence.tokens ?? [])
    .map((t) => t.pinyin)
    .filter(Boolean)
    .join(" ");
}

const out = {};
let matched = 0;
const unmatched = [];
for (const v of vocab) {
  const cands = byWord.get(v.simplified) ?? [];
  if (cands.length === 0) {
    unmatched.push(v.id);
    continue;
  }
  cands.sort((a, b) => score(a, v.hsk_level) - score(b, v.hsk_level));
  const best = cands[0];
  out[v.id] = {
    sentence_id: best.id,
    zh: best.chinese,
    pinyin: pinyinOf(best),
    en: best.translation?.en ?? "",
    audio: best.audio?.normal ?? null,
    hsk_level: best.hsk_level,
  };
  matched += 1;
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");

console.log(`Matched ${matched} / ${vocab.length} vocab entries`);
console.log(`Unmatched: ${unmatched.length}`);
if (unmatched.length > 0 && unmatched.length <= 25) {
  const ids = new Set(unmatched);
  const sample = vocab.filter((v) => ids.has(v.id)).slice(0, 25);
  for (const v of sample) {
    console.log(`  ${v.id}  ${v.simplified}  (HSK ${v.hsk_level})`);
  }
}

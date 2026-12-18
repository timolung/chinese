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
const OVERRIDES = path.resolve(
  __dirname,
  "..",
  "data",
  "sentences-overrides.json",
);
const OUT = path.resolve(__dirname, "..", "data", "sentences.json");

const vocab = JSON.parse(fs.readFileSync(VOCAB, "utf8"));
const sentences = JSON.parse(fs.readFileSync(SENTENCES_SRC, "utf8"));
const overrides = fs.existsSync(OVERRIDES)
  ? JSON.parse(fs.readFileSync(OVERRIDES, "utf8"))
  : {};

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
let matchedBySubstring = 0;
const unmatched = [];
for (const v of vocab) {
  let cands = byWord.get(v.simplified) ?? [];
  let viaSubstring = false;
  if (cands.length === 0) {
    // Fallback: the tokenizer may have merged this word into a compound
    // (e.g. 示 → 表示) or split a multi-char entry across tokens
    // (e.g. 不客气 → 不 / 客气). Scan for substring containment.
    cands = sentences.filter((s) => s.chinese?.includes(v.simplified));
    viaSubstring = cands.length > 0;
  }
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
  if (viaSubstring) matchedBySubstring += 1;
}

// Overrides win — fills in gaps the dataset can't cover and lets you
// replace any auto-match by vocab id.
let overrideCount = 0;
const vocabIds = new Set(vocab.map((v) => v.id));
for (const [id, entry] of Object.entries(overrides)) {
  if (!vocabIds.has(id)) continue; // ignore stale overrides
  out[id] = entry;
  overrideCount += 1;
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");

const finalUnmatched = unmatched.filter((id) => !overrides[id]);
console.log(`Matched ${matched} / ${vocab.length} vocab entries`);
console.log(`  via tokenized word: ${matched - matchedBySubstring}`);
console.log(`  via substring fallback: ${matchedBySubstring}`);
console.log(`Overrides applied: ${overrideCount}`);
console.log(`Unmatched after overrides: ${finalUnmatched.length}`);
if (finalUnmatched.length > 0 && finalUnmatched.length <= 25) {
  const ids = new Set(finalUnmatched);
  const sample = vocab.filter((v) => ids.has(v.id)).slice(0, 25);
  for (const v of sample) {
    console.log(`  ${v.id}  ${v.simplified}  (HSK ${v.hsk_level})`);
  }
}

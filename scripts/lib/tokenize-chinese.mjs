// Pure Chinese tokenizer: jieba cut + optional Traditional→Simplified
// conversion + resolution against data/vocab.json and data/cedict.json.
//
// Used by scripts/import-stories.mjs for reading content, and
// scripts/lib/transcribe-and-tokenize.mjs for captions. The video
// pipeline needs per-character timing on top of this — that layering
// stays in transcribe-and-tokenize.mjs.
//
// Exports:
//   tokenizeChinese(text, opts?)
//     opts.convertToSimplified: default true (safe to leave on; the
//       conversion is idempotent for already-simplified text)
//   summarizeCoverage(tokens) → { totalTokens, resolvedVocab,
//                                 resolvedCedict, unresolved }

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import jieba from "nodejieba";
import * as OpenCC from "opencc-js";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const VOCAB_JSON = join(REPO_ROOT, "data", "vocab.json");
const CEDICT_JSON = join(REPO_ROOT, "data", "cedict.json");

const _toSimplified = OpenCC.Converter({ from: "tw", to: "cn" });

let _vocabByText = null;
let _cedict = null;

function loadVocabByText() {
  if (_vocabByText) return _vocabByText;
  const vocab = JSON.parse(readFileSync(VOCAB_JSON, "utf8"));
  _vocabByText = new Map(vocab.map((v) => [v.simplified, v.id]));
  return _vocabByText;
}

function loadCedict() {
  if (_cedict !== null) return _cedict;
  _cedict = existsSync(CEDICT_JSON)
    ? JSON.parse(readFileSync(CEDICT_JSON, "utf8"))
    : {};
  return _cedict;
}

// Returns null if the token is pure whitespace or punctuation so the
// caller can decide whether to drop it or render it as-is (punctuation
// still carries reading meaning in prose).
function classify(word) {
  const trimmed = word.trim();
  if (!trimmed) return "whitespace";
  // CJK detection: at least one character in CJK Unified range.
  const hasCJK = /[一-鿿]/.test(trimmed);
  return hasCJK ? "word" : "punct";
}

export function tokenizeChinese(text, opts = {}) {
  const { convertToSimplified = true } = opts;
  const vocabByText = loadVocabByText();
  const cedict = loadCedict();
  const source = convertToSimplified ? _toSimplified(text) : text;
  const pieces = jieba.cut(source);
  const tokens = [];
  for (const piece of pieces) {
    const kind = classify(piece);
    if (kind === "whitespace") continue;
    if (kind === "punct") {
      tokens.push({ text: piece, vocab_id: null, kind: "punct" });
      continue;
    }
    const vocabId = vocabByText.get(piece) ?? null;
    const token = { text: piece, vocab_id: vocabId, kind: "word" };
    if (!vocabId && cedict[piece]) {
      token.cedict = {
        pinyin: cedict[piece].pinyin,
        english: cedict[piece].english.slice(0, 5),
      };
    }
    tokens.push(token);
  }
  return tokens;
}

export function summarizeCoverage(tokens) {
  const words = tokens.filter((t) => t.kind === "word");
  const resolvedVocab = words.filter((t) => t.vocab_id).length;
  const resolvedCedict = words.filter((t) => !t.vocab_id && t.cedict).length;
  return {
    totalTokens: words.length,
    resolvedVocab,
    resolvedCedict,
    unresolved: words.length - resolvedVocab - resolvedCedict,
  };
}

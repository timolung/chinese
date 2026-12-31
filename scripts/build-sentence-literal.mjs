#!/usr/bin/env node
// Word-by-word literal English glosses for every example sentence, so
// Translate can show "if · you · have · time …" under a loose English
// translation. Local, free. For each word, the first of: measure word after
// a number; lib/literal-context.mjs (meaning set by neighbours); data/word-meanings.json;
// data/literal-glosses.json; data/vocab.json; CC-CEDICT. Reading-aware via the sentence's pinyin.
//   node scripts/build-sentence-literal.mjs
// Writes data/sentence-literal.json: { [sentenceId]: string[] } with
// one gloss per entry of sentence.tok ("" where none).

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanGlosses, loadCedict, pickEntry } from "./lib/cedict.mjs";
import { contextGloss } from "./lib/literal-context.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS = [
  "sentence-corpus.json",
  "sentences-tatoeba.json",
  "sentences-wiktionary.json",
  "sentences-adapted.json",
  "sentences-first.json",
  "sentences-more.json",
];
// Short glosses where vocab.json's first sense reads badly in a sentence:
// { word: gloss }, or "word:reading" for one reading of it.
const GLOSSES = JSON.parse(readFileSync(join(REPO_ROOT, "data", "literal-glosses.json"), "utf8"));
const OUT = join(REPO_ROOT, "data", "sentence-literal.json");

const HAN = /\p{Script=Han}/u;

// Context rule: right after 这/那/每/几 or a number, a character with a
// "classifier for …" sense is a measure word (这本书: 本 is not "root").
const COUNTER_BEFORE = /^([这那哪每几两半多]|[一二三四五六七八九十百千万零两]+|\d+)$/;
// data/literal-measure-words.json: afterNumber = words clearer as their own
// meaning (一杯茶 "a cup"); notMeasure = nouns that also follow numbers.
const { afterNumber: AFTER_COUNT, notMeasure } = JSON.parse(
  readFileSync(join(REPO_ROOT, "data", "literal-measure-words.json"), "utf8"),
);
const NOT_MEASURE = new Set(notMeasure);

function measureGloss(cedict, word, reading, prev) {
  if (!prev || !COUNTER_BEFORE.test(prev)) return null;
  if (AFTER_COUNT[word]) return AFTER_COUNT[word];
  if ([...word].length !== 1) return null;
  if (NOT_MEASURE.has(word)) return null;
  const e = pickEntry(cedict.get(word), reading);
  const isClassifier = e?.english.some((g) => /^(classifier|measure word) for/i.test(g));
  return isClassifier ? "(measure)" : null;
}

function tidy(g) {
  return g
    .replace(/^(\((bound form|literary|coll\.|old|archaic|dialect|Tw|classical|formal|lit\.)\)\s*)+/gi, "")
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*\[[^\]]*\]/g, "")
    .trim()
    .replace(/^to /, "");
}

const MAX = 24;
const samePinyin = (a, b) =>
  a.toLowerCase().replace(/[\s'’-]/g, "") === b.toLowerCase().replace(/[\s'’-]/g, "");

const MEANINGS = JSON.parse(readFileSync(join(REPO_ROOT, "data", "word-meanings.json"), "utf8"));
const vocab = new Map(); // word → its entries
for (const v of JSON.parse(readFileSync(join(REPO_ROOT, "data", "vocab.json"), "utf8")))
  vocab.set(v.simplified, [...(vocab.get(v.simplified) ?? []), v]);

function vocabGloss(word, reading) {
  const entries = vocab.get(word) ?? [];
  const e = entries.find((v) => reading && samePinyin(v.pinyin, reading)) ?? entries[0];
  if (!e) return "";
  if (/^(general |polite )?(measure word|classifier)/i.test(e.english[0])) return "(measure)";
  const senses = (MEANINGS[word]?.[0].en ?? e.english)
    .flatMap((g) => g.split(/;\s*/))
    .map(tidy)
    .map((g) => g.replace(/^be (?=\w+$)/, ""))
    .filter((g) => g && !HAN.test(g));
  return senses.find((g) => g.length <= MAX) ?? "";
}

// data/word-meanings.json: which sentences use a meaning that isn't the word's main one.
const other = new Map();
for (const [word, meanings] of Object.entries(MEANINGS))
  for (const m of meanings.slice(1)) for (const id of m.s) other.set(`${id} ${word}`, tidy(m.en[0]) || m.en[0]);

function gloss(cedict, word, reading) {
  const reviewed = GLOSSES[`${word}:${reading?.toLowerCase()}`] ?? GLOSSES[word];
  if (reviewed) return reviewed;
  const known = vocabGloss(word, reading);
  if (known) return known;
  const e = pickEntry(cedict.get(word), reading);
  if (!e) return "";
  const senses = cleanGlosses(e.english)
    .flatMap((g) => g.split(/;\s*/))
    .map(tidy)
    .filter((g) => g && !HAN.test(g) && !/^(surname|abbr|CL:|see |used in|variant|erhua)/i.test(g));
  const g = senses.find((s) => s.length <= 18) ?? senses[0] ?? "";
  return g.length > MAX ? g.slice(0, MAX - 2).trimEnd() + "…" : g;
}

// Split pinyin syllables across tokens by Han char count; erhua 儿 after
// a syllable ending in r takes no syllable of its own.
function readings(tok, py) {
  const syl = py.trim().split(/\s+/).filter((p) => /[a-zü]/i.test(p));
  const out = [];
  let i = 0;
  for (const t of tok) {
    const chars = [...t].filter((c) => HAN.test(c));
    const parts = [];
    for (let k = 0; k < chars.length; k++) {
      if (chars[k] === "儿" && k > 0 && /r$/i.test(parts[parts.length - 1] ?? "")) continue;
      parts.push(syl[i++] ?? "");
    }
    out.push(parts.join(""));
  }
  return i === syl.length ? out : null;
}

const cedict = await loadCedict();
const sentences = CORPUS.flatMap(
  (name) => JSON.parse(readFileSync(join(REPO_ROOT, "data", name), "utf8")).sentences,
);
const out = {};
let words = 0, empty = 0;
for (const s of sentences) {
  const rd = readings(s.tok, s.py);
  out[s.id] = s.tok.map((t, i) => {
    if (!HAN.test(t)) return "";
    words++;
    const g =
      measureGloss(cedict, t, rd?.[i] || null, s.tok[i - 1]) ??
      contextGloss(s.tok, i, (w) => vocab.get(w)?.[0].pos) ??
      other.get(`${s.id} ${t}`) ??
      gloss(cedict, t, rd?.[i] || null);
    if (!g) empty++;
    return g;
  });
}
const ids = Object.keys(out).sort();
writeFileSync(OUT, "{\n" + ids.map((id) => `${JSON.stringify(id)}:${JSON.stringify(out[id])}`).join(",\n") + "\n}\n");
console.log(`✓ ${ids.length} sentences, ${words} words, ${empty} without gloss → ${OUT}`);
const sample = sentences.filter((x) => /这本书一百|那家企业|三张|一杯/.test(x.zh)).slice(0, 4).map((x) => x.id);
for (const id of ["hsk2-0290", ...sample]) {
  const s = sentences.find((x) => x.id === id);
  console.log(`${s.en}\n   ${s.tok.map((t, i) => `${t}=${out[id][i]}`).join(" | ")}`);
}

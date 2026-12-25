#!/usr/bin/env node
// Second example sentences for HSK 5-9 words that have only one. Each is
// written by hand (or in a Claude Code session, no API) around a real use of
// the word: how Wiktionary's examples and quotations, the stories or
// CC-CEDICT's longer entries use it, cut down to a sentence for practice.
//
//   node scripts/import-adapted-sentences.mjs lines.txt [more.txt ...]
//
// One sentence per line: word | Chinese | English [| pinyin, if ours is wrong]
// Adds to data/sentences-adapted.json, in the same form as
// data/sentence-corpus.json; a word's new sentence replaces its old one. Then
// run build-sentence-literal.mjs. A line is refused when the sentence doesn't
// fit every exercise, has a word that isn't in vocab.json or more than one
// that is learned later, or is already in the app.

import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fits, hanOnly, laterWords, splitRule } from "./lib/pick-sentences.mjs";
import { sentencePinyin } from "./lib/sentence-pinyin.mjs";
import { levelOf, vocabWords } from "./lib/vocab-words.mjs";

const DATA = join(dirname(dirname(fileURLToPath(import.meta.url))), "data");
const OUT = join(DATA, "sentences-adapted.json");
const read = (name) => JSON.parse(readFileSync(join(DATA, name), "utf8")).sentences;

const corpus = read("sentence-corpus.json");
const others = [...corpus, ...read("sentences-tatoeba.json"), ...read("sentences-wiktionary.json")];
const taken = new Set(others.map((s) => hanOnly(s.zh)));
const maySplit = await splitRule(corpus);
const toPinyin = sentencePinyin();

const byWord = new Map(); // the word it was written for → sentence
if (existsSync(OUT)) for (const s of read("sentences-adapted.json")) byWord.set(s.for, s);

function check(word, zh, en, tok) {
  if (!levelOf(word)) return "not a vocab word";
  if (!/[a-z]/.test(en ?? "")) return "no English";
  if (!/[。？！]$/.test(zh)) return "no full stop";
  if (taken.has(hanOnly(zh))) return "already in the app";
  if (!tok.includes(word)) return `cut as ${tok.join(" ")}`;
  const unknown = tok.filter((t) => !levelOf(t));
  if (unknown.length) return `not in the word list: ${unknown.join(" ")}`;
  if (!fits({ zh, tok })) return `${tok.length} words, ${zh.length} characters`;
  if (laterWords(tok, word) > 1) return "more than one later word";
  return null;
}

let added = 0;
let refused = 0;
for (const file of process.argv.slice(2)) {
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [word, zh = "", en, py] = line.split("|").map((x) => x.trim());
    const tok = vocabWords(zh, maySplit);
    const problem = check(word, zh, en, tok);
    if (problem) {
      console.error(`${word}: ${problem}: ${zh}`);
      refused++;
      continue;
    }
    taken.add(hanOnly(zh));
    byWord.set(word, {
      id: `ada-${createHash("sha256").update(zh).digest("hex").slice(0, 10)}`,
      zh,
      py: py || toPinyin(zh, tok),
      en,
      lvl: Math.max(...tok.map(levelOf)),
      tok,
      g: [],
      for: word,
    });
    added++;
  }
}

const sentences = [...byWord.values()].sort((a, b) => a.lvl - b.lvl || a.id.localeCompare(b.id));
writeFileSync(
  OUT,
  `{"v":1,"src_ref":"","sentences":[\n${sentences.map((s) => JSON.stringify(s)).join(",\n")}\n]}\n`,
);
console.log(`${added} added, ${refused} refused, ${sentences.length} in all`);

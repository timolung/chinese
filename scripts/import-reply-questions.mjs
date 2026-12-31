#!/usr/bin/env node
// Questions for statements the app already has, so they can be built as a reply.
// Written by hand (or in a Claude Code session, no API); the reply itself is
// never new, only its question and the tiles that don't belong.
//
//   node scripts/import-reply-questions.mjs lines.txt [more.txt ...]
//
// One per line: sentence id | question | English | wrong tiles [| pinyin, if ours is wrong]
// Adds to data/reply-questions.json; a sentence's new question replaces its old
// one, and "id | -" takes it out. A line is refused when the sentence is gone or
// doesn't fit word order, or a word isn't in vocab.json.
// By hand: a wrong tile must not make another good reply of the same length.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hanOnly, splitRule } from "./lib/pick-sentences.mjs";
import { sentencePinyin } from "./lib/sentence-pinyin.mjs";
import { levelOf, vocabWords } from "./lib/vocab-words.mjs";

const DATA = join(dirname(dirname(fileURLToPath(import.meta.url))), "data");
const OUT = join(DATA, "reply-questions.json");
const read = (name) => JSON.parse(readFileSync(join(DATA, name), "utf8")).sentences;

const corpus = read("sentence-corpus.json");
const sentences = new Map(
  [corpus, ...["tatoeba", "wiktionary", "adapted", "first"].map((n) => read(`sentences-${n}.json`))].flat().map((s) => [s.id, s]),
);
const maySplit = await splitRule(corpus);
const toPinyin = sentencePinyin();

// 哪儿 is one syllable, nǎr; 儿子 and 女儿 aren't.
const erhua = (zh) => (hanOnly(zh).match(/[哪那这点]儿(?![子女])/g) ?? []).length;
const joinEr = (zh, py) => (erhua(zh) ? py.replace(/(diǎn|nà|nǎ|zhè) [ée]r(?! (zi|nǚ))/g, "$1r") : py);

const byReply = new Map();
if (existsSync(OUT)) for (const r of JSON.parse(readFileSync(OUT, "utf8")).questions) byReply.set(r.for, r);

function check(reply, zh, en, tok, decoys, py) {
  if (!reply) return "no such sentence";
  if (reply.tok.length < 4 || reply.tok.length > 10) return `reply of ${reply.tok.length} words`;
  if (!/[。？！]$/.test(zh)) return "no full stop";
  if (!/[a-z]/i.test(en ?? "")) return "no English";
  if (tok.join("") !== hanOnly(zh)) return `cut as ${tok.join(" ")}`;
  const unknown = [...tok, ...decoys].filter((t) => !levelOf(t));
  if (unknown.length) return `not in the word list: ${unknown.join(" ")}`;
  if (decoys.length < 1 || decoys.length > 3) return "one to three wrong tiles";
  if (new Set(decoys).size < decoys.length || decoys.some((d) => reply.tok.includes(d))) return "a wrong tile is there twice";
  if (py.split(" ").length !== hanOnly(zh).length - erhua(zh)) return `pinyin: ${py}`;
  return null;
}

let refused = 0;
for (const file of process.argv.slice(2))
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [id, zh = "", en, wrong = "", own] = line.split("|").map((x) => x.trim());
    if (zh === "-") {
      byReply.delete(id);
      continue;
    }
    const reply = sentences.get(id);
    const tok = vocabWords(zh.replace(/哪国人/g, "哪 国 人"), maySplit);
    const decoys = wrong.split(/\s+/).filter(Boolean);
    const py = own ?? joinEr(zh, toPinyin(zh, tok));
    const problem = check(reply, zh, en, tok, decoys, py);
    if (problem) {
      console.error(`${id}: ${problem}: ${zh}`);
      refused++;
      continue;
    }
    const lvl = Math.max(...tok.map(levelOf));
    byReply.set(id, { for: id, q: { id: `rep-${id}`, zh, py, en, lvl, tok, g: [] }, decoys });
  }

const questions = [...byReply.values()];
writeFileSync(OUT, `{"v":1,"questions":[\n${questions.map((q) => JSON.stringify(q)).join(",\n")}\n]}\n`);
console.log(`${questions.length} questions, ${refused} lines refused`);

#!/usr/bin/env node
// Easy sentences for the first lessons, from Tatoeba (tatoeba.org, CC BY 2.0 FR).
//   node scripts/import-first-sentences.mjs
// Writes data/sentences-first.json, in the same form as data/sentence-corpus.json.
// Run build-sentence-literal.mjs afterwards.
//
// data/tatoeba-first.json lists them: { id: English }, null to use Tatoeba's. Each
// was read, and may only have words of data/first-lessons.json.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tidy } from "./lib/pick-sentences.mjs";
import { sentencePinyin } from "./lib/sentence-pinyin.mjs";
import { rows } from "./lib/tatoeba.mjs";
import { vocabWords } from "./lib/vocab-words.mjs";

const DATA = join(dirname(dirname(fileURLToPath(import.meta.url))), "data");
const readJson = (name) => JSON.parse(readFileSync(join(DATA, name), "utf8"));

const picks = readJson("tatoeba-first.json");
const allowed = new Set(readJson("first-lessons.json").flatMap((l) => l.words));
const chinese = new Map((await rows("cmn", "cmn_sentences_detailed.tsv.bz2")).map(([id, , zh]) => [id, zh]));
const english = new Map((await rows("eng", "eng_sentences.tsv.bz2")).map(([id, , en]) => [id, en]));
const translation = new Map();
for (const [zh, en] of await rows("cmn", "cmn-eng_links.tsv.bz2"))
  if (zh in picks && !translation.has(zh) && english.has(en)) translation.set(zh, english.get(en));

const toPinyin = sentencePinyin();
const sentences = Object.entries(picks).map(([id, ours]) => {
  if (!chinese.has(id)) throw new Error(`${id}: no longer on Tatoeba`);
  const zh = tidy(chinese.get(id));
  // 不 客气 → 不客气: one word where the lessons teach it as one.
  const tok = vocabWords(zh.replace(/哪国人/g, "哪 国 人")).reduce((out, t) => {
    if (allowed.has(out.at(-1) + t)) out.push(out.pop() + t);
    else out.push(t);
    return out;
  }, []);
  const other = tok.filter((t) => !allowed.has(t));
  const en = ours ?? translation.get(id);
  if (other.length || !en) throw new Error(`${id} ${zh}: ${other.length ? `not in the first lessons: ${other}` : "no English"}`);
  return { id: `tat-${id}`, zh, py: toPinyin(zh, tok).replace(/(diǎn|nà|nǎ|zhè) ér/g, "$1r"), en, lvl: 1, tok, g: [] };
});

writeFileSync(
  join(DATA, "sentences-first.json"),
  `{"v":1,"src_ref":"","sentences":[\n${sentences.map((s) => JSON.stringify(s)).join(",\n")}\n]}\n`,
);
console.log(`${sentences.length} sentences`);

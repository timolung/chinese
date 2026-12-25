#!/usr/bin/env node
// More example sentences, from Tatoeba (tatoeba.org, CC BY 2.0 FR).
//   node scripts/import-tatoeba.mjs
// Writes data/sentences-tatoeba.json, in the same form as
// data/sentence-corpus.json. Run build-sentence-literal.mjs afterwards.
//
// Only sentences made entirely of vocab words, with an English translation, by
// authors who write natural Chinese. Of those, just enough to bring each word
// in LEVELS up to PER_WORD sentences it can be practised with, counting the
// corpus.
// data/tatoeba-rejects.json: ids left out after reading them. They aren't
// replaced, so what's left has all been read.
// data/tatoeba-english.json: { id: English } for good sentences Tatoeba has no
// English for, written with Claude. All of these are added.
//
// The downloads are kept in ~/.cache/tatoeba; delete it to get newer ones.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fits, hanOnly, laterWords, splitRule, tidy } from "./lib/pick-sentences.mjs";
import { sentencePinyin } from "./lib/sentence-pinyin.mjs";
import { levelOf, vocabWords, words } from "./lib/vocab-words.mjs";

const DATA = join(dirname(dirname(fileURLToPath(import.meta.url))), "data");
const CACHE = join(homedir(), ".cache", "tatoeba");
const EXPORTS = "https://downloads.tatoeba.org/exports/per_language";

const PER_WORD = 8; // two times through a lesson
const LEVELS = [3, 4, 5, 6, 7]; // add one once its sentences can be read through
const TOO_ALIKE = 0.5; // share of words two sentences for one word have in common

// Authors who haven't said they are native speakers but read like it. Used
// after the ones who have.
const ALSO_GOOD = new Set([
  "Martha", "fucongcong", "nickyeow", "DaoSeng", "sysko",
  "fercheung", "trieuho", "fenfang557", "vicch", "zhouj1955",
]);

const readJson = (name) => JSON.parse(readFileSync(join(DATA, name), "utf8"));

async function rows(lang, name) {
  const path = join(CACHE, name);
  if (!existsSync(path)) {
    console.log(`Downloading ${name} ...`);
    const res = await fetch(`${EXPORTS}/${lang}/${name}`);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  }
  return execFileSync("bzcat", [path], { maxBuffer: 2 ** 30 })
    .toString()
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split("\t"));
}

// Loan words and names spelled with vocab characters.
const NOT_WORDS = /撒油那啦|罗马/;

async function loadCandidates(corpus, ourEnglish) {
  const maySplit = await splitRule(corpus);
  const native = new Set();
  for (const [, skill, user] of await rows("cmn", "cmn_user_languages.tsv.bz2"))
    if (skill === "5") native.add(user);
  const english = new Map((await rows("eng", "eng_sentences.tsv.bz2")).map(([id, , en]) => [id, en]));
  const translation = new Map();
  for (const [zh, en] of await rows("cmn", "cmn-eng_links.tsv.bz2"))
    if (!translation.has(zh) && english.has(en)) translation.set(zh, english.get(en));

  const seen = new Set(corpus.map((s) => hanOnly(s.zh)));
  const out = [];
  for (const [id, , text, user] of await rows("cmn", "cmn_sentences_detailed.tsv.bz2")) {
    const isNative = native.has(user);
    const en = translation.get(id) ?? ourEnglish[id];
    if (!en || !(isNative || ALSO_GOOD.has(user))) continue;
    const zh = tidy(text);
    const key = hanOnly(zh);
    if (seen.has(key) || /[\dA-Za-z]/.test(zh) || NOT_WORDS.test(zh)) continue;
    const tok = vocabWords(zh, maySplit);
    if (!fits({ zh, tok }) || !tok.every(levelOf)) continue;
    seen.add(key);
    out.push({ id: `tat-${id}`, zh, en, tok, isNative });
  }
  return out;
}

const alike = (a, b) => {
  const x = new Set(a.tok);
  const y = new Set(b.tok);
  const both = [...x].filter((w) => y.has(w)).length;
  return both / Math.min(x.size, y.size) > TOO_ALIKE;
};

function choose(candidates, corpus) {
  const usable = new Map(words.map((w) => [w, []])); // word → its sentences
  const byWord = new Map(words.map((w) => [w, []]));
  const add = (s) => {
    for (const w of new Set(s.tok)) if (laterWords(s.tok, w) <= 1) usable.get(w)?.push(s);
  };
  corpus.filter(fits).forEach(add);
  for (const s of candidates) for (const w of new Set(s.tok)) byWord.get(w).push(s);

  const chosen = new Set();
  for (const word of words.filter((w) => LEVELS.includes(levelOf(w)))) {
    const mine = usable.get(word);
    const rank = (s) =>
      (s.isNative ? 0 : 2) + laterWords(s.tok, word) + Math.abs(s.tok.length - 7) / 3;
    const pool = byWord
      .get(word)
      .filter((s) => !chosen.has(s) && laterWords(s.tok, word) <= 1)
      .map((s) => ({ s, r: rank(s) }))
      .sort((a, b) => a.r - b.r || a.s.id.localeCompare(b.s.id));
    for (const { s } of pool) {
      if (mine.length >= PER_WORD) break;
      if (mine.some((m) => alike(m, s))) continue;
      chosen.add(s);
      add(s);
    }
  }
  return [...chosen];
}

const { sentences: corpus } = readJson("sentence-corpus.json");
const rejects = new Set(readJson("tatoeba-rejects.json"));
const toPinyin = sentencePinyin();

const ourEnglish = readJson("tatoeba-english.json");
const candidates = await loadCandidates(corpus, ourEnglish);
const isOurs = (s) => s.id.slice("tat-".length) in ourEnglish;
const chosen = [
  ...choose(candidates.filter((s) => !isOurs(s)), corpus),
  ...candidates.filter(isOurs),
];
const sentences = chosen
  .filter((s) => !rejects.has(s.id))
  .map(({ id, zh, en, tok }) => ({
    id,
    zh,
    py: toPinyin(zh, tok),
    en,
    lvl: Math.max(...tok.map(levelOf)),
    tok,
    g: [],
  }))
  .sort((a, b) => a.lvl - b.lvl || a.id.localeCompare(b.id, "en", { numeric: true }));

writeFileSync(
  join(DATA, "sentences-tatoeba.json"),
  `{"v":1,"src_ref":"","sentences":[\n${sentences.map((s) => JSON.stringify(s)).join(",\n")}\n]}\n`,
);
const perLevel = Object.entries(Object.groupBy(sentences, (s) => s.lvl)).map(([l, a]) => `HSK${l} ${a.length}`);
console.log(`${candidates.length} candidates, ${chosen.length} chosen, ${sentences.length} kept: ${perLevel.join(", ")}`);

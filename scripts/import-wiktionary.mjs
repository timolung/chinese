#!/usr/bin/env node
// More example sentences, from Wiktionary (en.wiktionary.org, CC BY-SA 4.0),
// as extracted by kaikki.org.
//   node scripts/import-wiktionary.mjs
// Writes data/sentences-wiktionary.json, in the same form as
// data/sentence-corpus.json. Run after import-tatoeba.mjs, then run
// build-sentence-literal.mjs.
//
// Only usage examples in Mandarin made entirely of vocab words, for words in
// LEVELS with fewer than ENOUGH sentences they can be practised with.
// data/wiktionary-edits.json, made by reading them: { sentence: null } leaves
// one out, { sentence: { en, py } } corrects it. (Wiktionary has pinyin too,
// but much of it is made by machine and no better than ours.)
//
// The examples are kept in ~/.cache/wiktionary/examples.jsonl. Without that
// file they are taken from the whole dictionary, a 1.2 GB download.

import { createHash } from "node:crypto";
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import { fits, hanOnly, laterWords, splitRule, tidy } from "./lib/pick-sentences.mjs";
import { sentencePinyin } from "./lib/sentence-pinyin.mjs";
import { levelOf, vocabWords, words } from "./lib/vocab-words.mjs";

const DATA = join(dirname(dirname(fileURLToPath(import.meta.url))), "data");
const CACHE = join(homedir(), ".cache", "wiktionary");
const EXAMPLES = join(CACHE, "examples.jsonl");
const DICTIONARY = "https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl";

const LEVELS = [5, 6, 7];
const ENOUGH = 3;

const readJson = (name) => JSON.parse(readFileSync(join(DATA, name), "utf8"));

async function downloadExamples() {
  console.log(`Downloading ${DICTIONARY} ...`);
  const res = await fetch(DICTIONARY);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  mkdirSync(CACHE, { recursive: true });
  const out = createWriteStream(`${EXAMPLES}.part`);
  for await (const line of createInterface({ input: Readable.fromWeb(res.body) })) {
    if (!line.includes('"examples"')) continue;
    for (const { examples = [] } of JSON.parse(line).senses ?? [])
      for (const { text, english, type, tags } of examples)
        if (text) out.write(`${JSON.stringify({ text, english, type, tags })}\n`);
  }
  await new Promise((done) => out.end(done));
  renameSync(`${EXAMPLES}.part`, EXAMPLES);
}

const { sentences: corpus } = readJson("sentence-corpus.json");
// Those with our own English were picked for words this leaves short, so they
// don't count towards what is short here.
const tatoeba = readJson("sentences-tatoeba.json").sentences;
const ourEnglish = readJson("tatoeba-english.json");
const others = [...corpus, ...tatoeba.filter((s) => !(s.id.slice("tat-".length) in ourEnglish))];
const edits = readJson("wiktionary-edits.json");
const maySplit = await splitRule(corpus);
const toPinyin = sentencePinyin();

const easy = new Map(); // word → how many sentences it can be practised with
const helped = (tok) => [...new Set(tok)].filter((w) => laterWords(tok, w) <= 1);
for (const s of others.filter(fits)) for (const w of helped(s.tok)) easy.set(w, (easy.get(w) ?? 0) + 1);
const short = new Set(words.filter((w) => LEVELS.includes(levelOf(w)) && (easy.get(w) ?? 0) < ENOUGH));

if (!existsSync(EXAMPLES)) await downloadExamples();
const seen = new Set([...corpus, ...tatoeba].map((s) => hanOnly(s.zh)));
const sentences = [];
let left = 0;
for (const line of readFileSync(EXAMPLES, "utf8").split("\n").filter(Boolean)) {
  const { text, english, type, tags } = JSON.parse(line);
  // Other kinds of Chinese are tagged with their own romanisation.
  if (type === "quotation" || !english || !tags?.includes("Pinyin") || !/[。？！]$/.test(text)) continue;
  const zh = tidy(text);
  if (seen.has(hanOnly(zh)) || /[\dA-Za-z（「×/]/.test(zh)) continue;
  const tok = vocabWords(zh, maySplit);
  if (!tok.every(levelOf) || !fits({ zh, tok }) || !helped(tok).some((w) => short.has(w))) continue;
  seen.add(hanOnly(zh));
  if (edits[zh] === null) {
    left++;
    continue;
  }
  sentences.push({
    id: `wik-${createHash("sha256").update(zh).digest("hex").slice(0, 10)}`,
    zh,
    py: toPinyin(zh, tok),
    en: english,
    lvl: Math.max(...tok.map(levelOf)),
    tok,
    g: [],
    ...edits[zh],
  });
}
sentences.sort((a, b) => a.lvl - b.lvl || a.id.localeCompare(b.id));

writeFileSync(
  join(DATA, "sentences-wiktionary.json"),
  `{"v":1,"src_ref":"","sentences":[\n${sentences.map((s) => JSON.stringify(s)).join(",\n")}\n]}\n`,
);
console.log(`${sentences.length} kept, ${left} left out`);

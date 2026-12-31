#!/usr/bin/env node
// Sentences for words that had none or only one: data/more-sentences.txt, written by
// hand and cut into words there, as splitting them is what went wrong for these words.
//   node scripts/import-more-sentences.mjs
// Writes data/sentences-more.json, in the same form as data/sentence-corpus.json. Run
// build-sentence-literal.mjs afterwards.

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hanOnly } from "./lib/pick-sentences.mjs";
import { sentencePinyin } from "./lib/sentence-pinyin.mjs";
import { levelOf } from "./lib/vocab-words.mjs";

const DATA = join(dirname(dirname(fileURLToPath(import.meta.url))), "data");
const toPinyin = sentencePinyin();
const sentences = readFileSync(join(DATA, "more-sentences.txt"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"))
  .map((line) => {
    const [head, text, en, py] = line.split("|").map((x) => x.trim());
    const [word, tatoeba] = head.split(" ");
    const inText = word.replaceAll("…", ""); // …极了
    const tok = text.split(" ").map(hanOnly);
    const zh = text.replaceAll(" ", "");
    if (!tok.includes(inText) || !/[。？！]$/.test(zh) || !en) throw new Error(line);
    const id = tatoeba ? `tat-${tatoeba}` : `ada-${createHash("sha256").update(zh).digest("hex").slice(0, 10)}`;
    // Every 儿 here but 女儿 is an ending: huàr.
    const lvl = Math.max(...tok.map((t) => levelOf(t) ?? 1), levelOf(word));
    return { id, zh, py: py || toPinyin(zh, tok).replace(/(?<!nǚ) (r|er|ér)(?= |$)/g, "r"), en, lvl, tok, g: [], for: word };
  });
writeFileSync(
  join(DATA, "sentences-more.json"),
  `{"v":1,"src_ref":"","sentences":[\n${sentences.map((s) => JSON.stringify(s)).join(",\n")}\n]}\n`,
);
console.log(`${sentences.length} sentences`);

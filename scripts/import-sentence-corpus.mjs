#!/usr/bin/env node
// Build the slim sentence corpus from no7z/hsk-sentences-audio.
// Emits:
//   data/sentence-corpus.json  { v, src_ref, sentences: [{id,zh,py,en,lvl,tok,g}] }
//   data/grammar-points.json   [{id,level,label,label_zh,cat_en,count}]
// Local only; no network.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadNo7zGrammar,
  loadNo7zSentences,
  no7zRef,
} from "./lib/no7z.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.resolve(__dirname, "..", "data");
const HAN = /\p{Script=Han}/u;

const src = loadNo7zSentences();
const sentences = [];
const grammarCounts = {};
let dropped = 0;

for (const s of src) {
  const tok = (s.tokens ?? []).map((t) => t.word).filter(Boolean);
  const han = [...s.chinese].filter((c) => HAN.test(c)).join("");
  if (!tok.length || tok.join("") !== han) {
    dropped++;
    continue;
  }
  const g = s.grammar_tags ?? [];
  sentences.push({
    id: s.id,
    zh: s.chinese,
    py: s.pinyin,
    en: s.translation?.en ?? "",
    lvl: s.hsk_level,
    tok,
    g,
  });
  for (const id of g) grammarCounts[id] = (grammarCounts[id] ?? 0) + 1;
}

const { points, i18n } = loadNo7zGrammar();
const grammar = points
  .filter((p) => grammarCounts[p.id])
  .map((p) => ({
    id: p.id,
    level: p.level,
    label: i18n.points?.[p.id]?.label ?? p.label,
    label_zh: p.label,
    cat_en: i18n.categories?.[p.cat] ?? p.cat,
    count: grammarCounts[p.id],
  }));

const write = (name, obj) =>
  fs.writeFileSync(path.join(DATA, name), JSON.stringify(obj) + "\n");

write("sentence-corpus.json", { v: 1, src_ref: no7zRef(), sentences });
write("grammar-points.json", grammar);

console.log(`sentences: ${sentences.length} (dropped ${dropped})`);
console.log(`grammar points with sentences: ${grammar.length}/${points.length}`);

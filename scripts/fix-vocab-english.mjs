#!/usr/bin/env node
// Drop CC-CEDICT surname lines ("surname Duan") from vocab English; a
// word left with no meaning gets the common CEDICT entry for its own
// pinyin (first 6 glosses). The HSK
// source list sometimes took the proper-noun entry. Local, free.
//   node scripts/fix-vocab-english.mjs          # dry run: print changes
//   node scripts/fix-vocab-english.mjs --write  # write data/vocab.json

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanGlosses, loadCedict, pickEntry } from "./lib/cedict.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const VOCAB = join(REPO_ROOT, "data", "vocab.json");
const write = process.argv.includes("--write");

const SURNAME = /^surname\b/i;
// "surname and personal name" (姓名) is the real meaning; only fix
// glosses that are a bare surname line.
const isSurnameLine = (g) => /^surname( [A-Z][\w ]*)?$/i.test(g.trim()) || /^surname \w+( or \w+)?$/i.test(g.trim());

const cedict = await loadCedict();
const vocab = JSON.parse(readFileSync(VOCAB, "utf8"));
let changed = 0;
for (const w of vocab) {
  if (!SURNAME.test(w.english[0] ?? "") || !isSurnameLine(w.english[0])) continue;
  // Words that already list real senses just lose the surname gloss.
  let next = w.english.filter((g) => !isSurnameLine(g));
  if (!next.length) {
    // Surname-only: take the common CEDICT entry for this reading.
    const e = pickEntry(cedict.get(w.simplified), w.pinyin.split(",").pop().trim());
    next = e && !e.proper ? cleanGlosses(e.english).filter((g) => !SURNAME.test(g)).slice(0, 6) : [];
    if (!next.length) {
      console.log(`skip ${w.simplified} ${w.pinyin}: no common entry`);
      continue;
    }
  }
  console.log(`${w.simplified} ${w.pinyin}: ${w.english.join("; ")}\n    → ${next.join("; ")}`);
  w.english = next;
  changed++;
}
console.log(`${changed} words ${write ? "updated" : "would change (dry run)"}`);
if (write && changed) {
  writeFileSync(VOCAB, JSON.stringify(vocab, null, 2) + "\n");
}

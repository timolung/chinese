#!/usr/bin/env node
// Real readings of our words that the app doesn't teach (占 zhān "to divine"),
// so a game never calls one wrong. For words of one character and those in
// data/word-readings.json. Local, free.
//   node scripts/build-rare-readings.mjs
// Writes data/rare-readings.json: { [word]: pinyin[] }.

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCedict, pinyinNumToDiacritics } from "./lib/cedict.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const data = (f) => join(REPO_ROOT, "data", f);
const vocab = JSON.parse(readFileSync(data("vocab.json"), "utf8"));
const taught = JSON.parse(readFileSync(data("word-readings.json"), "utf8"));
const cedict = await loadCedict();

const norm = (p) => p.normalize("NFC").toLowerCase().replace(/[\s'’·-]/g, "");

const out = {};
for (const { simplified: w, pinyin } of vocab) {
  if (out[w] || ([...w].length > 1 && !taught[w])) continue;
  const known = new Set([pinyin, ...(taught[w] ?? []).map((r) => r.pinyin)].map(norm));
  const all = (cedict.get(w) ?? []).flatMap((e) => [
    e.pinyin,
    // "Taiwan pr. [xi2]", "also pr. [...]"
    ...e.english.flatMap((g) => [...g.matchAll(/\bpr\. \[([^\]]+)\]/g)].map((m) => pinyinNumToDiacritics(m[1]))),
  ]);
  const rare = [...new Set(all.map(norm))].filter((p) => !known.has(p)).sort();
  if (rare.length) out[w] = rare;
}
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(data("rare-readings.json"), JSON.stringify(sorted) + "\n");
console.log(`${Object.keys(sorted).length} words with a rare reading`);

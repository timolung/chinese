#!/usr/bin/env node
// Characters read more than one way across our vocab words (行 is xíng
// in 不行 but háng in 银行), so the breakdown popup can show the reading
// used in the word it was opened from and mention the others. Local, free.
//   node scripts/build-char-gloss.mjs && node scripts/build-char-readings.mjs
// Writes data/char-readings.json: { [char]: Reading[] }, where Reading is
// { pinyin, english[], words[] }. The first is the character's usual
// reading; its english is empty because the popup already has it. words
// are easiest first.

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCedict } from "./lib/cedict.mjs";
import { bestEntry, glosses, wordSyllables } from "./lib/char-entries.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const data = (f) => join(REPO_ROOT, "data", f);
const OUT = data("char-readings.json");
const vocab = JSON.parse(readFileSync(data("vocab.json"), "utf8"));
const charGloss = JSON.parse(readFileSync(data("char-gloss.json"), "utf8"));
const cedict = await loadCedict();

// CEDICT's only meaning is a rare one that has nothing to do with our word:
// 佛 fú is "head ornament", but we only have it in 仿佛.
const NO_MEANING = new Set(["佛 fú"]);

const TONES = /[̀́̄̌]/g;
const toneless = (p) => p.normalize("NFD").replace(TONES, "");

const standalone = new Map(); // char → pinyin as an HSK word, same pick as the popup
for (const v of vocab)
  if ([...v.simplified].length === 1 && !standalone.has(v.simplified)) standalone.set(v.simplified, v.pinyin);

const byReading = new Map(); // char → reading → vocab rows
const easiestFirst = [...vocab].sort(
  (a, b) => a.hsk_level - b.hsk_level || (a.freq_rank ?? Infinity) - (b.freq_rank ?? Infinity),
);
for (const w of easiestFirst) {
  const chars = [...w.simplified];
  const syllables = chars.length > 1 && wordSyllables(w, cedict);
  if (!syllables) continue;
  chars.forEach((c, i) => {
    const usual = (standalone.get(c) ?? charGloss[c]?.pinyin)?.toLowerCase();
    if (!usual) return;
    const said = syllables[i].toLowerCase();
    // An unstressed syllable (清楚 qīngchu) is still the usual reading.
    const reading = said === toneless(usual) ? usual : said;
    if (reading !== usual && !cedict.get(c)?.some((e) => e.pinyin.toLowerCase() === reading)) return;
    if (!byReading.has(c)) byReading.set(c, new Map([[usual, []]]));
    const rows = byReading.get(c);
    if (!rows.has(reading)) rows.set(reading, []);
    if (!rows.get(reading).includes(w)) rows.get(reading).push(w);
  });
}

const out = {};
for (const c of [...byReading.keys()].sort()) {
  const [[usual, usualRows], ...others] = byReading.get(c);
  if (others.length === 0) continue;
  const words = (rows) => [...new Set(rows.map((w) => w.simplified))];
  out[c] = [
    { pinyin: usual, english: [], words: words(usualRows) },
    ...others.map(([pinyin, rows]) => {
      const all = cedict.get(c).filter((e) => e.pinyin.toLowerCase() === pinyin && glosses(e).length && !NO_MEANING.has(`${c} ${pinyin}`));
      const ordinary = all.filter((e) => !e.proper); // 藏 "storehouse" over "Tibet"
      const entries = ordinary.length ? ordinary : all;
      // Breakdowns describe the usual reading, so only the words count.
      const use = {
        readings: [pinyin],
        breakdowns: [],
        words: rows.map((w) => [...w.english, ...cedict.get(w.simplified).flatMap(glosses)].join("; ")),
      };
      // No meaning of its own (便 pián, only in 便宜): left empty.
      if (!entries.length) return { pinyin, english: [], words: words(rows) };
      // The best fit first, then the main sense of any other entry (了 liǎo
      // is "to finish", but "to understand" in 了解).
      const best = bestEntry(entries, use).english;
      const rest = entries.map((e) => glosses(e)[0]).filter((g) => !best.includes(g)).slice(0, 2);
      const english = [...new Set([...best.slice(0, 4 - rest.length), ...rest])];
      return { pinyin, english, words: words(rows) };
    }),
  ];
}
writeFileSync(OUT, "{\n" + Object.keys(out).map((k) => `${JSON.stringify(k)}:${JSON.stringify(out[k])}`).join(",\n") + "\n}\n");
console.log(`✓ ${Object.keys(out).length} characters → ${OUT}`);

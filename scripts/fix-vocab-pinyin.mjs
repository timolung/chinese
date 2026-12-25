#!/usr/bin/env node
// Correct vocab pinyin from CC-CEDICT. The HSK source list had wrong tones,
// lost ü (女 "nǔ") and stray digits (桌子 "zhuōzi5").
//
//   one reading in CEDICT        → use it
//   several                      → data/vocab-pinyin-choices.json
//                                  ({ word: reading }), which must be a
//                                  CEDICT reading; otherwise keep ours if
//                                  CEDICT has it, else report the word
//   not in CEDICT                → the choice, if there is one
//   spoken tone change of 一 / 不 → kept (不用 búyòng)
// Local, free.
//   node scripts/fix-vocab-pinyin.mjs          # dry run: print changes
//   node scripts/fix-vocab-pinyin.mjs --write  # write data/vocab.json

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCedict } from "./lib/cedict.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const VOCAB = join(REPO_ROOT, "data", "vocab.json");
const CHOICES = join(REPO_ROOT, "data", "vocab-pinyin-choices.json");

// Entries that only point elsewhere don't count as a reading.
const POINTER = /^(surname |(old |archaic |erhua |Japanese )?variant |used in |see |also pr|\((old|archaic|literary|dialect|Tw)\))/i;

const key = (p) => p.normalize("NFC").toLowerCase().replace(/[\s'’·-]/g, "");

// ["nǚ", "ér"] → "nǚ'ér"
function spell(syllables) {
  return syllables
    .map((s, i) => (i > 0 && /^[aeo]/i.test(s.normalize("NFD")) ? `'${s}` : s))
    .join("")
    .normalize("NFC");
}

function readingsOf(entries) {
  const common = entries.filter((e) => !e.proper);
  const pool = common.length ? common : entries;
  const real = pool.filter((e) => e.english.some((g) => !POINTER.test(g)));
  const out = new Map();
  for (const e of real.length ? real : pool) out.set(key(spell(e.syllables)), e.syllables);
  return out;
}

// Same but for the tone of 一 or 不, which changes in speech.
function onlySandhi(word, ours, syllables) {
  const chars = [...word];
  if (chars.length !== syllables.length) return false;
  const options = syllables.map((s, i) =>
    chars[i] === "一" ? ["yī", "yí", "yì", "yi"] : chars[i] === "不" ? ["bù", "bú", "bu"] : [s],
  );
  let all = [""];
  for (const o of options) all = all.flatMap((a) => o.map((s) => a + s));
  return all.some((a) => key(a) === key(ours));
}

const write = process.argv.includes("--write");
const cedict = await loadCedict();
const choices = existsSync(CHOICES) ? JSON.parse(readFileSync(CHOICES, "utf8")) : {};
const vocab = JSON.parse(readFileSync(VOCAB, "utf8"));
const unresolved = [];
const ambiguous = [];
const unusedChoices = new Set(Object.keys(choices));
let changed = 0;

for (const w of vocab) {
  const entries = cedict.get(w.simplified);
  if (!entries) {
    // Not in CEDICT: our choice, else just drop a neutral-tone "5".
    unusedChoices.delete(w.simplified);
    const next = choices[w.simplified] ?? w.pinyin.replace(/5\b/g, "");
    if (next !== w.pinyin) changed++;
    w.pinyin = next;
    continue;
  }
  const readings = readingsOf(entries);
  const ours = w.pinyin.split(",")[0].trim();
  let pick;
  if (w.simplified in choices) {
    const all = entries.map((e) => e.syllables);
    unusedChoices.delete(w.simplified);
    pick = all.find((s) => key(spell(s)) === key(choices[w.simplified]));
    if (!pick) throw new Error(`${w.simplified}: ${choices[w.simplified]} is not a CEDICT reading`);
  } else if (readings.size === 1) {
    pick = [...readings.values()][0];
  } else {
    pick = readings.get(key(ours));
    (pick ? ambiguous : unresolved).push(
      `${w.hsk_level} ${w.simplified} ${ours} [${[...readings.keys()].join(" ")}]`,
    );
    if (!pick) continue;
  }
  if (onlySandhi(w.simplified, ours, pick) && key(ours) !== key(spell(pick))) continue;
  let next = spell(pick);
  if (!/^\p{Lu}/u.test(ours)) next = next.toLowerCase();
  if (key(next) === key(w.pinyin)) continue; // at most spacing differs
  console.log(`${w.hsk_level} ${w.simplified} ${w.pinyin} → ${next}`);
  w.pinyin = next;
  changed++;
}
if (unusedChoices.size) console.log("choices for unknown words:", [...unusedChoices].join(" "));
for (const u of unresolved) console.log("UNRESOLVED", u);
if (process.argv.includes("--ambiguous")) for (const a of ambiguous) console.log("AMBIGUOUS", a);
console.log(`${changed} words ${write ? "updated" : "would change (dry run)"}, ${unresolved.length} unresolved`);
if (write && changed) writeFileSync(VOCAB, JSON.stringify(vocab, null, 2) + "\n");

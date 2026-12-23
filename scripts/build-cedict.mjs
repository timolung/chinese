#!/usr/bin/env node
// One-shot: downloads CEDICT if not cached, parses it, writes a lean
// JSON dictionary keyed by simplified text to data/cedict.json.
// That file is gitignored. It's regenerated from mdbg.net on each
// deploy (see .github/workflows/deploy.yml) and shipped as a static
// asset for client-side word lookup in stories. Also read directly
// by local import scripts on your Mac.

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCedict, orderGlosses, pickEntry } from "./lib/cedict.mjs";
import { glosses } from "./lib/char-entries.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT_PATH = join(REPO_ROOT, "data", "cedict.json");
// Already picked to fit our words (冬 "winter", not "beating a drum").
const charGloss = JSON.parse(readFileSync(join(REPO_ROOT, "data", "char-gloss.json"), "utf8"));

console.log("Parsing CEDICT ...");
const all = await loadCedict();
const dict = {}; // simplified → { pinyin, english[] }
let kept = 0;
for (const [simp, entries] of all) {
  const e = entryFor(simp, entries);
  // Names go last, but stay: 陈 "to display" is a surname in most stories.
  const names = e.proper ? [] : entries.filter((x) => x.proper && samePinyin(x, e));
  const english = [e, ...names].flatMap((x) => x.english);
  dict[simp] = { pinyin: e.pinyin, english: [...new Set(orderGlosses(english))] };
  kept++;
}

writeFileSync(OUT_PATH, JSON.stringify(dict));
console.log(`✓ Wrote ${OUT_PATH} (${kept.toLocaleString()} entries)`);

function samePinyin(a, b) {
  return a.pinyin.toLowerCase() === b.pinyin.toLowerCase();
}

function entryFor(word, entries) {
  const g = charGloss[word];
  if (g) return entries.find((e) => e.pinyin === g.pinyin && glosses(e)[0] === g.english[0]) ?? g;
  const e = pickEntry(entries);
  if (!e.proper || [...word].length === 1) return e;
  // 山水 is "landscape" before it is a company, unless the everyday sense
  // is a rare one.
  const rare = /^\((\w+\) \()?(slang|dialect|coll|old|archaic)/i;
  const everyday = entries.find(
    (x) => !x.proper && samePinyin(x, e) && glosses(x).length && !x.english.some((g) => rare.test(g)),
  );
  return everyday ?? e;
}

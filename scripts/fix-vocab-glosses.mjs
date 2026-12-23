#!/usr/bin/env node
// Replace vocab English whose first gloss is wrong or obscure. The HSK
// source list used thesaurus synonyms in no useful order (老师 "rabbi",
// 爱情 "god"), and the first gloss is what lists and hints show.
//
// A word is rewritten when CC-CEDICT doesn't back up its first gloss: no
// shared word with any CEDICT gloss. It gets the CEDICT glosses for its
// reading, or a hand-picked entry from data/vocab-gloss-fixes.json
// ({ word: string[] }), which always wins; null there means leave as is.
// Every other word only has "love_affair" underscores cleaned.
// Local, free.
//   node scripts/fix-vocab-glosses.mjs          # dry run: print changes
//   node scripts/fix-vocab-glosses.mjs --write  # write data/vocab.json

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanGlosses, loadCedict, pickEntry } from "./lib/cedict.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const VOCAB = join(REPO_ROOT, "data", "vocab.json");
const FIXES = join(REPO_ROOT, "data", "vocab-gloss-fixes.json");
const MAX_GLOSSES = 5;

const STOP = new Set(
  "a an the to of or and in on for with be is one ones sb sth etc by at from as it that used not cl".split(" "),
);
const stem = (w) =>
  w.length > 4 ? w.replace(/(ing|edly|ed|ies|es|s|ly|ness|ment|ion|y|e)$/, "") : w;

function keywords(gloss) {
  const words = gloss.toLowerCase().replace(/\[[^\]]*\]/g, "").split(/[^a-z]+/);
  return new Set(words.filter((w) => w && !STOP.has(w)).map(stem));
}

function overlaps(a, b) {
  for (const x of a)
    for (const y of b)
      if (x === y || (Math.min(x.length, y.length) >= 4 && (x.startsWith(y) || y.startsWith(x))))
        return true;
  return false;
}

// Rare or dated senses, shown last.
const MINOR = /\((classical|literary|archaic|old|loanword|slang|Tw|dialect|math|bound form|fig|botany|sports)\b/i;
// Notes about the entry, not meanings.
const NOTE = /^(CL:|erhua |variant of|used in |used for |see |also (written|pr)|abbr\. (for|of)|\(Taiwan pr)/i;

function tidy(gloss) {
  return gloss
    .replace(/\s*\(CL:[^)]*\)/g, "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/[㐀-鿿]+\|([㐀-鿿]+)/g, "$1")
    .replace(/^\((bound form|idiom|coll\.|formal|informal|literary|specifier|law)\) /, "")
    .replace(/\s+/g, " ")
    .trim();
}

function fromCedict(entry) {
  const usable = cleanGlosses(entry.english).filter((g) => !NOTE.test(g));
  const ordered = [
    ...usable.filter((g) => !MINOR.test(g)),
    ...usable.filter((g) => MINOR.test(g)),
  ];
  return [...new Set(ordered.map(tidy))].filter((g) => g && g.length <= 90).slice(0, MAX_GLOSSES);
}

const write = process.argv.includes("--write");
const cedict = await loadCedict();
const fixes = existsSync(FIXES) ? JSON.parse(readFileSync(FIXES, "utf8")) : {};
const vocab = JSON.parse(readFileSync(VOCAB, "utf8"));
const unusedFixes = new Set(Object.keys(fixes));
let changed = 0;

for (const w of vocab) {
  unusedFixes.delete(w.simplified);
  let next = w.english.map((g) => g.replaceAll("_", " "));
  let tag = "clean";
  if (w.simplified in fixes) {
    next = fixes[w.simplified] ?? next;
    tag = "fix";
  } else {
    const entries = cedict.get(w.simplified);
    const backed =
      !entries ||
      overlaps(keywords(next[0] ?? ""), keywords(entries.flatMap((e) => e.english).join(" ")));
    if (!backed) {
      const glosses = fromCedict(pickEntry(entries, w.pinyin.split(",")[0]));
      if (glosses.length) {
        next = glosses;
        tag = "cedict";
      }
    }
  }
  if (JSON.stringify(next) === JSON.stringify(w.english)) continue;
  if (tag !== "clean")
    console.log(`${w.hsk_level} ${tag} ${w.simplified} ${w.pinyin}: ${w.english.slice(0, 3).join("; ")} → ${next.join("; ")}`);
  w.english = next;
  changed++;
}
if (unusedFixes.size) console.log("fixes for unknown words:", [...unusedFixes].join(" "));
console.log(`${changed} words ${write ? "updated" : "would change (dry run)"}`);
if (write && changed) writeFileSync(VOCAB, JSON.stringify(vocab, null, 2) + "\n");

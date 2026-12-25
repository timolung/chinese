#!/usr/bin/env node
// Build the sets of easily mixed-up words (看 / 看见 / 看到), each word with a
// note on when to use it. Notes are written by hand (or in a Claude Code
// session), no API; the example under each word is a real sentence from the
// app's own sentence files, never a new one.
//
//   node scripts/import-similar-words.mjs sets.txt [more.txt ...]
//
// One set per line, words parted by " | ":
//   不用 = no need to; spoken | 不必 = no need to, a little more formal
// The shortest fitting sentence is picked. When it shows another sense, end
// the note with " @" and some text the right sentence contains:
//   叫 = by, spoken passive @叫雨淋
// or with " @-" for no example. Rewrites data/similar-words.json.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const LONGEST_NOTE = 80;
const read = (name) => JSON.parse(fs.readFileSync(path.join(DATA, name), "utf8"));

const known = new Set(read("vocab.json").map((v) => v.simplified));
const sentences = [];
const byWord = new Map();
for (const name of ["sentence-corpus.json", "sentences-tatoeba.json", "sentences-wiktionary.json"]) {
  for (const s of read(name).sentences) {
    sentences.push(s);
    for (const w of new Set(s.tok)) {
      if (!byWord.has(w)) byWord.set(w, []);
      byWord.get(w).push(s);
    }
  }
}

// Short and easy first; one that also uses another word of the set last.
function pick(word, others, containing) {
  const cost = (s) => {
    const length = [...s.zh].length;
    return (
      Math.max(0, 7 - length) * 3 +
      Math.max(0, length - 14) +
      s.lvl +
      (others.some((o) => s.tok.includes(o)) ? 20 : 0)
    );
  };
  const fits = containing
    ? sentences.filter((s) => s.zh.includes(word) && s.zh.includes(containing))
    : [...(byWord.get(word) ?? [])];
  return fits.sort((a, b) => cost(a) - cost(b) || a.id.localeCompare(b.id))[0];
}

const problems = [];
const sets = [];
let bare = 0;
for (const file of process.argv.slice(2)) {
  for (const line of fs.readFileSync(file, "utf8").split("\n").filter((l) => l.trim())) {
    const parts = line.split(" | ").map((part) => {
      const [, w, use, containing] = part.match(/^(\S+) = (.+?)(?: @(\S+))?$/) ?? [];
      if (!w) problems.push(`cannot read "${part}"`);
      else if (!known.has(w)) problems.push(`${w} is not in the word list`);
      else if (use.length > LONGEST_NOTE) problems.push(`${w}: note over ${LONGEST_NOTE} letters`);
      return { w, use, containing };
    });
    const words = parts.map((p) => p.w);
    if (words.length < 2 || new Set(words).size < words.length) problems.push(`bad set: ${words}`);
    sets.push(
      parts.map(({ w, use, containing }) => {
        const s = containing === "-" ? undefined : pick(w, words.filter((o) => o !== w), containing);
        if (!s) {
          bare++;
          if (containing && containing !== "-") problems.push(`${w}: no sentence with ${containing}`);
          return { w, use };
        }
        return { w, use, zh: s.zh, en: s.en };
      }),
    );
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
fs.writeFileSync(path.join(DATA, "similar-words.json"), `[\n${sets.map((s) => JSON.stringify(s)).join(",\n")}\n]\n`);
console.log(`${sets.length} sets, ${new Set(sets.flat().map((x) => x.w)).size} words, ${bare} without a sentence`);

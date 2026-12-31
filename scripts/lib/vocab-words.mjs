// Cut text into words from data/vocab.json, as the sentence corpus does:
// jieba first, then anything it leaves that isn't a vocab word is split into
// ones that are (一天 → 一 天).

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import jieba from "nodejieba";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const HAN = /\p{Script=Han}/u;
const LONGEST = 5; // characters in a split-off word

export const vocab = JSON.parse(readFileSync(join(REPO_ROOT, "data", "vocab.json"), "utf8"));

// The order lessons teach words in (learnOrder in src/review/queries.ts), but for
// the set first lessons, all HSK 1.
const learnOrder = [...vocab].sort(
  (a, b) => a.hsk_level - b.hsk_level || (a.freq_rank ?? Infinity) - (b.freq_rank ?? Infinity),
);

const levels = new Map(); // word → HSK level; its lowest if repeated
const positions = new Map(); // word → place in learnOrder
export const words = []; // each once, in learnOrder
for (const v of learnOrder) {
  if (levels.has(v.simplified)) continue;
  levels.set(v.simplified, v.hsk_level);
  positions.set(v.simplified, words.length);
  words.push(v.simplified);
}

export const levelOf = (word) => levels.get(word);
export const positionOf = (word) => positions.get(word) ?? Infinity;

// Into the fewest vocab words, or null.
function split(text) {
  const chars = [...text];
  const best = [[]];
  for (let i = 0; i < chars.length; i++) {
    if (!best[i]) continue;
    for (let j = i + 1; j <= Math.min(chars.length, i + LONGEST); j++) {
      const word = chars.slice(i, j).join("");
      if (levels.has(word) && !(best[j]?.length <= best[i].length + 1)) best[j] = [...best[i], word];
    }
  }
  return best[chars.length] ?? null;
}

// Punctuation, digits and Latin text are left out. maySplit: asked about each
// word that would be split, with its pieces.
export function vocabWords(text, maySplit = () => true) {
  return jieba
    .cut(text.replace(/一起来/g, "一起 来"))
    .filter((t) => HAN.test(t))
    .flatMap((t) => {
      if (levels.has(t)) return [t];
      const pieces = split(t);
      return pieces && maySplit(t, pieces) ? pieces : [t];
    });
}

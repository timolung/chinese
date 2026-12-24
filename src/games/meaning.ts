// English meanings as answers: short enough for a button, and different
// enough that only one is right.

import { SHORT_MEANINGS } from "./shortMeanings.ts";

const HAN = /\p{Script=Han}/u;

const shorten = (s: string) =>
  s.replace(/\([^)]*(\)|$)/g, "").split(/[;；]/)[0].replace(/\s+/g, " ").trim();

// The first meaning, passing over cross-references like "see 挣扎", unless
// there is a better one for the word in shortMeanings.ts.
export function shortMeaning(english: string[], word = ""): string {
  if (SHORT_MEANINGS[word]) return SHORT_MEANINGS[word];
  return english.map(shorten).find((s) => s && !HAN.test(s)) ?? english[0] ?? "";
}

export type Meaning = { label: string; labelWords: Set<string>; allWords: Set<string> };

const FILLER = new Set(
  "a an the to of in on at for be is am are and or not one's sb sth somebody something someone".split(" "),
);
const wordsIn = (s: string) =>
  new Set((s.toLowerCase().match(/[a-z']+/g) ?? []).filter((w) => !FILLER.has(w)));

export function toMeaning(english: string[], word = ""): Meaning {
  const label = shortMeaning(english, word);
  return { label, labelWords: wordsIn(label), allWords: wordsIn([label, ...english].join(" ")) };
}

const shares = (a: Set<string>, b: Set<string>) => [...a].some((w) => b.has(w));

// Could one pass as the right answer for the other?
export const overlaps = (a: Meaning, b: Meaning) =>
  a.label.toLowerCase() === b.label.toLowerCase() ||
  shares(a.labelWords, b.allWords) ||
  shares(b.labelWords, a.allWords);

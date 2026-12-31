// Pairs the learner mixed up: which count, when one is asked again and when it is
// done. Pure; saved by store.ts. Never touches word progress.

import type { Vocab } from "../data/types.ts";
import { looksLike } from "../sentence-practice/distractors.ts";
import { toneless } from "../sentence-practice/sounds.ts";
import type { Item } from "../sentence-practice/types.ts";
import type { Sentence } from "../sentences/types.ts";

export type MixUp = {
  w: string; // the word it came up in: 晴天
  a: string; // what was right there, a character of it or all of it: 晴
  b: string; // what was picked: 睛
};
export type Pair = MixUp & {
  n: number; // days it was right, since it was last missed
  on: string; // the local day it last came up, 2026-12-30
};

export const DAYS = 3; // right on this many, and it is done
export const KEEP = 60; // the latest ones, so the row stays small

// The same whichever of the two was right.
export const pairId = ({ a, b }: MixUp) => [a, b].sort().join("|");

type Words = Map<string, Vocab>; // by headword

// Easy to mix up by their looks or their sound. Any other wrong answer is just that. Longer
// words look alike with a character in the same place: 训练 and 熟练, not 生词 and 产生.
export function alike(a: string, b: string, words: Words): boolean {
  if (a === b || a.length !== b.length) return false;
  if (a.length === 1 ? looksLike(a, b) : [...a].some((c, i) => c === b[i])) return true;
  const [x, y] = [words.get(a), words.get(b)];
  return !!x && !!y && toneless(x) === toneless(y);
}

// What an answer to a sentence exercise mixed up. `picked`: see Result.
export function mixUpsIn(item: Item, sentence: Sentence, picked: string | undefined, words: Words): MixUp[] {
  if (!picked) return [];
  const right = item.type === "fill" ? (item.blanks ?? []).map((i) => sentence.tok[i]) : null;
  return picked
    .split("|")
    .map((b, i) => ({ a: right ? right[i] : item.word, b }))
    .filter(({ a, b }) => words.has(a) && alike(a, b, words))
    .map(({ a, b }) => ({ w: a, a, b }));
}

// Asked from the next day on.
export function noted(pairs: Pair[], mixUps: MixUp[], today: string): Pair[] {
  const now = new Map(mixUps.map((m) => [pairId(m), { ...m, n: 0, on: today }]));
  return [...pairs.filter((p) => !now.has(pairId(p))), ...now.values()].slice(-KEEP);
}

export function answered(pairs: Pair[], pair: Pair, right: boolean, today: string): Pair[] {
  const n = right ? pair.n + 1 : 0;
  const others = pairs.filter((p) => pairId(p) !== pairId(pair));
  return n < DAYS ? [...others, { ...pair, n, on: today }] : others;
}

// Once a day each, those that have waited longest first.
export const dueOn = (pairs: Pair[], today: string): Pair[] =>
  pairs.filter((p) => p.on < today).sort((x, y) => x.on.localeCompare(y.on));

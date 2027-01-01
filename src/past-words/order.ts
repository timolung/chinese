// Which words of earlier lessons come back first: those furthest past their wait, in proportion to
// it. Pure.

import type { Progress, ProgressRow, Vocab } from "../data/types.ts";
import { isUnseen } from "../review/sm2.ts";
import { pastOf, shareOf } from "./store.ts";
import { timesOver } from "./wait.ts";

// How much a word's frequency in Chinese counts: this much up for the most common ones, down for the
// rarest. Little, as common words are in most sentences anyway.
const BY_FREQUENCY = 0.1;
const COMMON = 1000; // rank
const RARE = 25_000;

function commonness(rank = RARE): number {
  const r = Math.min(RARE, Math.max(COMMON, rank));
  return 1 + BY_FREQUENCY * (1 - (2 * Math.log(r / COMMON)) / Math.log(RARE / COMMON));
}

// A word's place in line; the highest is first. 0 for a word not met yet.
export const placeOf = (row: ProgressRow | undefined, word: Vocab, now = Date.now()): number =>
  !row || isUnseen(row) ? 0 : timesOver(pastOf(row), now) * commonness(word.freq_rank);

export const isWaitOver = (row: ProgressRow | undefined, now = Date.now()): boolean =>
  !!row && !isUnseen(row) && timesOver(pastOf(row), now) >= 1;

export function inOrder(words: Vocab[], progress: Progress, rng: () => number, now = Date.now()): Vocab[] {
  return words
    .map((word) => ({ word, place: placeOf(progress[word.id], word, now), tie: rng() }))
    .sort((a, b) => b.place - a.place || a.tie - b.tie)
    .map(({ word }) => word);
}

// Missed often lately. Without a limit, a few of these would take every place and push out the rest.
const HARD = 0.6;
export const isHard = (row: ProgressRow | undefined): boolean => !!row && shareOf(row) < HARD;
// At most, in one lesson.
export const HARD_CARDS = 1; // of 5
export const HARD_SENTENCES = 2; // of 8
export const HARD_IN_PART_FOUR = 3; // of 10

// The same order, but with hard words beyond the first `most` after all others.
export function limitHard(order: Vocab[], progress: Progress, most: number): Vocab[] {
  const later = new Set(order.filter((v) => isHard(progress[v.id])).slice(Math.max(0, most)));
  return [...order.filter((v) => !later.has(v)), ...later];
}

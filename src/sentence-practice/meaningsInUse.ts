// A word with several meanings (花: flower; to spend): which one the next sentence
// uses. Pure.

import type { RankedSentence } from "../sentences/rank.ts";
import type { WordMeaning } from "../word-card/useWordMeanings.ts";
import type { Rng } from "./types.ts";

const SECOND = 1 / 3; // how often it is not the main one
// Unfamiliar words the easiest sentence of a meaning may have beyond the easiest of all.
const EXTRA_UNKNOWN = 2;

// The ranked sentences of one meaning. Not every sentence of a word is sorted by
// meaning; those that aren't count as the main one.
export function ofOneMeaning(ranked: RankedSentence[], meanings: WordMeaning[], rng: Rng): RankedSentence[] {
  if (meanings.length < 2 || ranked.length === 0) return ranked;
  const others = meanings
    .slice(1)
    .map((m) => ranked.filter((r) => m.s.includes(r.sentence.id)))
    .filter((some) => some.length > 0 && some[0].unknown <= ranked[0].unknown + EXTRA_UNKNOWN);
  if (others.length === 0) return ranked;
  if (rng() < SECOND) return others[Math.floor(rng() * others.length)];
  const second = new Set(meanings.slice(1).flatMap((m) => m.s));
  const main = ranked.filter((r) => !second.has(r.sentence.id));
  return main.length ? main : ranked;
}

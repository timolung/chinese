// How much a word needs practice, and picking words by it.

import type { ProgressRow } from "../data/types.ts";
import { isDue } from "./sm2.ts";

// How many times likelier a word is than a learned one that was never missed
// and isn't due. Learning counts for a lot because learned words usually far
// outnumber them.
export function needWeight(row: ProgressRow | undefined): number {
  if (!row) return 1;
  const misses = Math.min(10, Math.max(0, row.review_count - row.correct_count));
  return (
    (1 + misses / 2) * (row.status === "learning" ? 5 : 1) * (isDue(row) ? 2 : 1)
  );
}

// Random order in which the first is each item in proportion to its weight.
export function weightedShuffle<T>(
  items: T[],
  weight: (item: T) => number,
  rng: () => number,
): T[] {
  return items
    .map((item) => ({ item, at: -Math.log(rng()) / weight(item) }))
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);
}

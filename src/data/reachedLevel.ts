// The highest HSK level the learner has got into: enough of its words are known
// or being learned that it isn't just one met in a story.

import type { Progress, Vocab } from "./types.ts";

const ENOUGH = 10;

export function reachedLevel(vocab: Vocab[], progress: Progress): number {
  const met = new Map<number, number>();
  for (const v of vocab)
    if ((progress[v.id]?.status ?? "new") !== "new") met.set(v.hsk_level, (met.get(v.hsk_level) ?? 0) + 1);
  return Math.max(1, ...[...met].filter(([, n]) => n >= ENOUGH).map(([level]) => level));
}

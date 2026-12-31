// The meanings of a word to practice: the main one, and the others once their HSK level is reached.

import type { WordMeaning } from "./useWordMeanings.ts";

export const taughtMeanings = (meanings: WordMeaning[] | undefined, level: number): WordMeaning[] =>
  (meanings ?? []).filter((m, i) => i === 0 || m.hsk <= level);

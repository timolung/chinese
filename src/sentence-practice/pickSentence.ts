// Choose a sentence for a word and exercise type: satisfy the type's
// limits, keep only the most comprehensible candidates, pick randomly.

import type { ProgressRow, Vocab } from "../data/types.ts";
import { rankSentences } from "../sentences/rank.ts";
import type { Sentence } from "../sentences/types.ts";
import { pickOne } from "./rng.ts";
import type { ExerciseType, Rng } from "./types.ts";

// Max context words (other than the target) the learner doesn't know yet.
// Translate needs every word producible; fill-in tolerates a little
// unknown context because those words get pinyin hints.
export const MAX_UNKNOWN: Record<ExerciseType, number> = {
  fill: 2,
  order: 1,
  translate: 0,
};

export function fitsType(
  s: Sentence,
  type: ExerciseType,
  wordLevel: number,
): boolean {
  switch (type) {
    case "fill":
      return s.zh.length <= 30;
    case "order":
      return s.tok.length >= 4 && s.tok.length <= 10;
    case "translate":
      return s.zh.length <= 16 && s.lvl <= wordLevel + 1;
  }
}

export function pickSentence(args: {
  candidates: Sentence[];
  word: string;
  wordLevel: number;
  type: ExerciseType;
  exclude?: Set<string>;
  progress: Record<string, ProgressRow>;
  vocabByHeadword: Map<string, Vocab>;
  rng: Rng;
  // Overrides MAX_UNKNOWN for this pick. The fewest-unknown sentences are
  // still the only ones chosen from.
  maxUnknown?: number;
}): Sentence | null {
  const { candidates, word, wordLevel, type, exclude, rng } = args;
  const ok = candidates.filter(
    (s) => !exclude?.has(s.id) && fitsType(s, type, wordLevel),
  );
  if (ok.length === 0) return null;
  const ranked = rankSentences(ok, word, args.progress, args.vocabByHeadword);
  const min = ranked[0].unknown;
  if (min > (args.maxUnknown ?? MAX_UNKNOWN[type])) return null;
  return pickOne(
    ranked.filter((r) => r.unknown === min),
    rng,
  ).sentence;
}

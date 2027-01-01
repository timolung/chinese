// Choose a sentence for a word and exercise type: satisfy the type's
// limits, keep only the comprehensible candidates, pick randomly.

import type { ProgressRow, Vocab } from "../data/types.ts";
import { inFirstLessons } from "../data/firstLessons.ts";
import { rankSentences, type RankedSentence } from "../sentences/rank.ts";
import { hasRecording } from "../sentences/recording.ts";
import type { Sentence } from "../sentences/types.ts";
import { easiest, withinLimit } from "./preferRecorded.ts";
import type { WordMeaning } from "../word-card/useWordMeanings.ts";
import { ofOneMeaning } from "./meaningsInUse.ts";
import { ofOneReading } from "./readings.ts";
import { pickOne } from "./rng.ts";
import type { ExerciseType, Rng } from "./types.ts";

// Max context words (other than the target) the learner doesn't know yet.
// Translate needs every word producible; fill-in tolerates a little
// unknown context because those words get pinyin hints.
export const MAX_UNKNOWN: Record<ExerciseType, number> = {
  fill: 2,
  order: 1,
  listen: 1,
  translate: 0,
  read: 1,
};

export function fitsType(
  s: Sentence,
  type: ExerciseType,
  wordLevel: number,
): boolean {
  switch (type) {
    case "fill":
    case "read":
      return s.zh.length <= 30;
    case "order":
      return s.tok.length >= 4 && s.tok.length <= 10;
    case "listen":
      return hasRecording(s.id) && fitsType(s, "order", wordLevel);
    case "translate":
      return s.zh.length <= 16 && s.lvl <= wordLevel + 1;
  }
}

// Any of them, but of those just as easy the one whose other words are furthest past their wait.
function pickWaiting(pool: RankedSentence[], { word, waiting, rng }: { word: string; waiting?: (word: string) => number; rng: Rng }): Sentence {
  const any = pickOne(pool, rng);
  if (!waiting) return any.sentence;
  const over = ({ sentence }: RankedSentence) =>
    [...new Set(sentence.tok)].reduce((n, t) => n + (t !== word && waiting(t) >= 1 ? waiting(t) : 0), 0);
  const equal = pool.filter((r) => r.unknown === any.unknown).map((r) => ({ r, n: over(r) }));
  const most = Math.max(...equal.map(({ n }) => n));
  return pickOne(equal.filter(({ n }) => n === most), rng).r.sentence;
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
  // Overrides MAX_UNKNOWN for this pick, and chooses only from the sentences
  // with the fewest unknown words, or one more if recorded, of one reading of
  // the word (readings.ts). Without it any
  // within the limit will do, or most words would get the same sentence every
  // time.
  maxUnknown?: number;
  meanings?: WordMeaning[]; // those to practice
  waiting?: (word: string) => number; // see BuildCtx
}): Sentence | null {
  const { candidates, word, wordLevel, type, exclude, rng, meanings = [] } = args;
  const ok = candidates.filter(
    (s) => !exclude?.has(s.id) && fitsType(s, type, wordLevel),
  );
  if (ok.length === 0) return null;
  const ranked = rankSentences(ok, word, args.progress, args.vocabByHeadword);
  const limit = args.maxUnknown ?? MAX_UNKNOWN[type];
  if (ranked[0].unknown > limit) return null;
  const some = ranked.filter((r) => r.unknown <= limit);
  if (args.maxUnknown === undefined) return pickWaiting(withinLimit(ofOneMeaning(some, meanings, rng), limit), args);
  const v = args.vocabByHeadword.get(word);
  const pinyin = v?.pinyin ?? "";
  const pool = ofOneMeaning(ofOneReading(some, candidates, word, pinyin, rng), meanings, rng);
  return pickWaiting(easiest(pool, limit, !!v && inFirstLessons(v)), args);
}

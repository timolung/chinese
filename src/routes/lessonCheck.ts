// The check due in a lesson, if its word can have one. Every word shown is one
// the learner knows or is learning, or in the lesson.

import type { Progress, Vocab } from "../data/types.ts";
import { checksDue, type Check } from "../lesson/checks.ts";
import type { Run } from "../lesson/engine.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { splitSyllables } from "../select-all/pinyin.ts";
import { meaningRound, readingRound, soundRound, studied, type Data, type Rand, type Round } from "../select-all/rounds.ts";
import { meaningQuestion, type MeaningQuestion } from "./lessonMeaning.ts";

export type LessonCheck = { check: Check } & (
  | { round: Round }
  | { round: null; word: Vocab; meaning: MeaningQuestion } // which meaning a sentence uses
  | { round: null; word: Vocab; meaning?: undefined; syllables: string[] } // pick the tones
);

const NONE = new Set<string>();

export function lessonCheck(
  run: Run,
  vocab: Vocab[],
  vocabById: Map<string, Vocab>,
  progress: Progress,
  data: Data,
  rand: Rand = Math.random,
  ctx?: BuildCtx, // the sentences, for a word with several meanings
): LessonCheck | null {
  const due = checksDue(run);
  if (due.length === 0) return null;
  const inLesson = new Set(run.words.map((w) => vocabById.get(w.id)?.id));
  const pool = [...vocab.filter((v) => inLesson.has(v.id)), ...studied(vocab, progress)];
  for (const check of due) {
    const word = vocabById.get(check.id);
    const item = word && makeCheck(check, word, pool, data, rand, ctx);
    if (item) return item;
  }
  return null;
}

// about: the meaning and sentence to ask about again.
export function makeCheck(
  check: Check,
  word: Vocab,
  pool: Vocab[],
  data: Data,
  rand: Rand,
  ctx?: BuildCtx,
  about?: { meaning: string; only: string },
): LessonCheck | null {
  if (check.kind !== "tone") {
    const make = check.kind === "sound" ? soundRound : meaningRound;
    const round = make(pool, data, rand, NONE, word);
    return round && { check, round };
  }
  // More than one way to say it: which ones, instead of the tone of one.
  const round = readingRound(pool, data, rand, NONE, word);
  if (round) return { check, round };
  const meaning = ctx && meaningQuestion(ctx, pool, data, word, rand, about);
  if (meaning) return { check, round: null, word, meaning };
  const syllables = splitSyllables(word.pinyin, [...word.simplified].length);
  return syllables && { check, round: null, word, syllables };
}

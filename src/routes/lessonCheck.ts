// The check due in a lesson, if its word can have one. Every word shown is one
// the learner knows or is learning, or in the lesson.

import type { Progress, Vocab } from "../data/types.ts";
import { checksDue, type Check } from "../lesson/checks.ts";
import type { Run } from "../lesson/engine.ts";
import { splitSyllables } from "../select-all/pinyin.ts";
import { meaningRound, readingRound, soundRound, type Data, type Rand, type Round } from "../select-all/rounds.ts";

export type LessonCheck = { check: Check } & (
  | { round: Round }
  | { round: null; word: Vocab; syllables: string[] } // pick the tones
);

const NONE = new Set<string>();

export function lessonCheck(
  run: Run,
  vocab: Vocab[],
  vocabById: Map<string, Vocab>,
  progress: Progress,
  data: Data,
  rand: Rand = Math.random,
): LessonCheck | null {
  const due = checksDue(run);
  if (due.length === 0) return null;
  const inLesson = new Set(run.words.map((w) => vocabById.get(w.id)?.id));
  const pool = vocab.filter((v) => inLesson.has(v.id) || (progress[v.id]?.status ?? "new") !== "new");
  for (const check of due) {
    const word = vocabById.get(check.id);
    if (!word) continue;
    if (check.kind !== "tone") {
      const make = check.kind === "sound" ? soundRound : meaningRound;
      const round = make(pool, data, rand, NONE, word);
      if (round) return { check, round };
      continue;
    }
    // More than one way to say it: which ones, instead of the tone of one.
    const round = readingRound(pool, data, rand, NONE, word);
    if (round) return { check, round };
    const syllables = splitSyllables(word.pinyin, [...word.simplified].length);
    if (syllables) return { check, round: null, word, syllables };
  }
  return null;
}

// How each word went in a finished lesson, kept in counters the lesson row
// doesn't otherwise use, so it syncs without a new sheet column:
//   review_count  → exercises done
//   reps          → misses, one digit per word after a leading 1
//   correct_count → needs more practice (1) or not (0), one digit per word, same way
// e.g. five words missed 0, 2, 0, 1, 0 times → reps 102010. A word has at
// most 10 exercises and its first can't count as a miss, so 9 is the most.
// The award replaces correct_count's leading 1: 2 = great, 3 = perfect.

import type { ProgressRow } from "../data/types.ts";
import type { Run, WordRun } from "./engine.ts";

export type WordResult = { id: string; misses: number; aside: boolean };
// perfect: everything right. great: everything right except translations
// (skipped, close or missed).
export type Award = "perfect" | "great";
export type LessonResults = {
  exercises: number;
  words: WordResult[];
  award: Award | null;
};

const needsPractice = (w: WordRun) => !!w.stuck || w.state === "aside";

function awardOf({ words }: Run): Award | null {
  if (words.some((w) => w.misses > (w.translateMisses ?? 0))) return null;
  return words.some((w) => w.translateOff || needsPractice(w)) ? "great" : "perfect";
}

export function resultsOf(run: Run): LessonResults {
  return {
    exercises:
      run.turn + (run.reviews?.length ?? 0) + (run.cards?.length ?? 0) + (run.partFour?.done ?? 0) + (run.redone ?? 0),
    words: run.words.map((w) => ({
      id: w.id,
      misses: w.misses,
      aside: needsPractice(w),
    })),
    award: awardOf(run),
  };
}

const pack = (digits: number[], lead = 1) => Number(lead + digits.join(""));

function unpack(n: number, length: number): { lead: number; digits: number[] } | null {
  const [lead, ...digits] = [...String(n)].map(Number);
  return digits.length === length && lead >= 1 && lead <= 3 ? { lead, digits } : null;
}

export function packResults({ exercises, words, award }: LessonResults) {
  return {
    review_count: exercises,
    reps: pack(words.map((w) => Math.min(9, w.misses))),
    correct_count: pack(
      words.map((w) => (w.aside ? 1 : 0)),
      award === "perfect" ? 3 : award === "great" ? 2 : 1,
    ),
  };
}

// null for a lesson finished before results were saved.
export function unpackResults(
  row: Pick<ProgressRow, "review_count" | "reps" | "correct_count">,
  wordIds: string[],
): LessonResults | null {
  const misses = unpack(row.reps, wordIds.length);
  const aside = unpack(row.correct_count, wordIds.length);
  if (!misses || !aside) return null;
  return {
    exercises: row.review_count,
    words: wordIds.map((id, i) => ({
      id,
      misses: misses.digits[i],
      aside: aside.digits[i] === 1,
    })),
    award:
      aside.lead === 3
        ? "perfect"
        : // Lessons from before awards: no misses is at least great.
          aside.lead === 2 || misses.digits.every((n) => n === 0)
          ? "great"
          : null,
  };
}

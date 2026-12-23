// How each word went in a finished lesson, kept in counters the lesson row
// doesn't otherwise use, so it syncs without a new sheet column:
//   review_count  → exercises done
//   reps          → misses, one digit per word after a leading 1
//   correct_count → set aside (1) or not (0), one digit per word, same way
// e.g. five words missed 0, 2, 0, 1, 0 times → reps 102010. A word has at
// most 10 exercises and its first can't count as a miss, so 9 is the most.

import type { ProgressRow } from "../data/types.ts";
import type { Run } from "./engine.ts";

export type WordResult = { id: string; misses: number; aside: boolean };
export type LessonResults = { exercises: number; words: WordResult[] };

export function resultsOf(run: Run): LessonResults {
  return {
    exercises: run.turn,
    words: run.words.map((w) => ({
      id: w.id,
      misses: w.misses,
      aside: w.state === "aside",
    })),
  };
}

const pack = (digits: number[]) => Number("1" + digits.join(""));

function unpack(n: number, length: number): number[] | null {
  const s = String(n);
  return s.length === length + 1 && s[0] === "1" ? [...s.slice(1)].map(Number) : null;
}

export function packResults({ exercises, words }: LessonResults) {
  return {
    review_count: exercises,
    reps: pack(words.map((w) => Math.min(9, w.misses))),
    correct_count: pack(words.map((w) => (w.aside ? 1 : 0))),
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
    words: wordIds.map((id, i) => ({ id, misses: misses[i], aside: aside[i] === 1 })),
  };
}

// Asymmetric link to flashcard scheduling: a first-try miss in sentence
// practice counts as an "Again" flashcard rating (word comes back for
// review soon). Correct answers never touch the schedule — sentence
// exercises are easier than recall, so they'd inflate "learned".
// Only words already in review (learning/learned) are affected.

import { getProgress, updateProgress } from "../data/useProgress.ts";
import { applyRating } from "../review/sm2.ts";
import type { Grade, Item } from "./types.ts";

export function shouldRecordMiss(
  item: Item,
  grade: Grade,
  status: string | undefined,
): boolean {
  return (
    grade === "wrong" &&
    item.attempt === 1 &&
    (status === "learning" || status === "learned")
  );
}

export function recordMiss(item: Item, grade: Grade): void {
  if (!shouldRecordMiss(item, grade, getProgress(item.wordId)?.status)) return;
  updateProgress(item.wordId, (prev) => applyRating(prev, item.wordId, "again"));
}

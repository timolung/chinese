// What a lesson result does to the word's flashcard schedule. A word's first
// flashcard counts as a real review, unless it was already reviewed today.
// Later right answers change nothing, and missed flashcards count as one
// "Again" a day, however many there are. Sentence exercises can only bring
// the next review forward, never put it off.

import type { ProgressRow } from "../data/types.ts";
import { isUnseen, type Rating } from "../review/sm2.ts";
import type { Outcome, WordRun } from "./engine.ts";

export const OUTCOME: Record<Rating, Outcome> = {
  again: "miss",
  hard: "partial",
  good: "correct",
  easy: "correct",
};

function reviewedToday(row: ProgressRow | null, now: Date): boolean {
  if (!row || isUnseen(row)) return false;
  return new Date(row.last_reviewed).toDateString() === now.toDateString();
}

// The rating to apply, or null to leave the schedule alone.
// `rating` is only given for flashcards.
export function scheduleRating(
  word: Pick<WordRun, "shown" | "lapsed">,
  row: ProgressRow | null,
  outcome: Outcome,
  rating?: Rating,
  now: Date = new Date(),
): Rating | null {
  if (!rating) return null;
  if (word.shown === 0 && !reviewedToday(row, now)) return rating;
  if (outcome === "miss" && !(word.lapsed && reviewedToday(row, now))) return "again";
  return null;
}

const STRUGGLED = 2; // misses: one can be a slip, or down to another word

// The word went badly enough to review tomorrow, however well its flashcard
// went: set aside, or a miss that makes two. Translations don't count.
export function reviewTomorrow(word: WordRun, outcome: Outcome): boolean {
  return (
    word.state === "aside" ||
    (outcome === "miss" && word.misses - (word.translateMisses ?? 0) >= STRUGGLED)
  );
}

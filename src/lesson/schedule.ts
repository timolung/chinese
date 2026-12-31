// What a lesson result does to the word's flashcard schedule. A word's first
// flashcard counts as a real review, unless it was already reviewed today.
// Later right answers change nothing, and missed flashcards count as one
// "Again" a day, however many there are. Sentence exercises can only bring
// the next review forward, never put it off.

import type { ProgressRow } from "../data/types.ts";
import { applyRating, isDue, isUnseen, type Rating } from "../review/sm2.ts";
import { countRating, practiceRating } from "../review/practice.ts";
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

// Flashcards of words from outside the lesson count as a review if one is due;
// otherwise they are practice, like "Review learned words". See above for null.
export function extraRating(row: ProgressRow | null, rating: Rating): Rating | null {
  return isDue(row) ? rating : practiceRating(row, rating);
}

export function applyExtraRating(
  prev: ProgressRow | null,
  id: string,
  rating: Rating,
): ProgressRow {
  const write = extraRating(prev, rating);
  return write ? applyRating(prev, id, write) : countRating(prev, id, rating);
}

const STRUGGLED = 2; // misses: one can be a slip, or down to another word

// The word went badly enough to review tomorrow, however well its flashcard
// went: too many tries, or a miss that makes two. Translations don't count.
export function reviewTomorrow(word: WordRun, outcome: Outcome): boolean {
  return (
    word.stuck ||
    word.state === "aside" ||
    (outcome === "miss" && word.misses - (word.translateMisses ?? 0) >= STRUGGLED)
  );
}

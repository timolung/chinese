// What a lesson result does to the word's flashcard schedule. Only
// flashcards count, never sentence exercises. A word's first flashcard counts
// as a real review, unless it was already reviewed today: redoing a lesson
// must not push a word weeks out. Later right answers change nothing, and
// missed flashcards count as one "Again" per run, however many there are.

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
  if (outcome === "miss" && !word.lapsed) return "again";
  return null;
}

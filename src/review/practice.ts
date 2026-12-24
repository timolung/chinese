// Practice-mode rating rules.
//
// In practice sessions ("review learned", "practice all starred") the
// user is drilling words they already know. Scheduling must stay
// stable — a tap on Good shouldn't push a learned word's next review
// further into the future. So Hard/Good/Easy just bump review_count /
// correct_count / last_reviewed and leave ease + interval + due alone.
//
// "Again" still demotes: if the user genuinely blanks on a card, they
// want it back in the active-learning rotation. We defer to the usual
// SM-2 rating there.
//
// A word never studied before (starred while reading) has no schedule to
// protect, so its first rating starts one.

import type { ProgressRow } from "../data/types.ts";
import type { ReviewMode } from "./queries.ts";
import { applyRating, createInitial, isUnseen, type Rating } from "./sm2.ts";

export function isPracticeMode(mode: ReviewMode | null): boolean {
  if (!mode) return false;
  return (
    mode.kind === "learned" ||
    mode.kind === "starred-all" ||
    mode.kind === "learning"
  );
}

// The rating to schedule by, or null to leave the schedule alone.
export function practiceRating(row: ProgressRow | null, rating: Rating): Rating | null {
  return rating === "again" || isUnseen(row) ? rating : null;
}

// Count a review without touching the schedule.
export function countRating(
  prev: ProgressRow | null,
  id: string,
  rating: Rating,
  now: Date = new Date(),
): ProgressRow {
  const base = prev ?? createInitial(id);
  return {
    ...base,
    id,
    last_reviewed: now.toISOString(),
    review_count: base.review_count + 1,
    correct_count: base.correct_count + (rating === "again" ? 0 : 1),
  };
}

export function applyPracticeRating(
  prev: ProgressRow | null,
  id: string,
  rating: Rating,
  now: Date = new Date(),
): ProgressRow {
  return practiceRating(prev, rating)
    ? applyRating(prev, id, rating, now)
    : countRating(prev, id, rating, now);
}

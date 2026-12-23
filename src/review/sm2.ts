// Minimal SM-2 variant: ease, interval (days), reps.
// Ratings: again | hard | good | easy
//   again  → reps=0, interval=1,  ease -= 0.20 (floor 1.3)
//   hard   → reps++, interval *= 1.2, ease -= 0.15 (floor 1.3)
//   good   → reps++, interval *= ease
//   easy   → reps++, interval *= ease * 1.3, ease += 0.15
//
// A card is "learned" once it has reached GRAD_REPS consecutive correct
// reviews. "Again" drops it back to "learning".

import type { ProgressRow, ReviewStatus } from "../data/types.ts";

export type Rating = "again" | "hard" | "good" | "easy";

export const DEFAULT_EASE = 2.5;
const EASE_MIN = 1.3;
export const GRAD_REPS = 3; // reps to graduate from "learning" to "learned"
const INITIAL_INTERVAL_FIRST_PASS = 1;

export function createInitial(id: string): ProgressRow {
  return {
    id,
    starred: false,
    status: "new",
    ease: DEFAULT_EASE,
    interval_days: 0,
    reps: 0,
    due: new Date().toISOString(),
    last_reviewed: "",
    review_count: 0,
    correct_count: 0,
  };
}

function nextDue(nowIso: string, intervalDays: number): string {
  const now = new Date(nowIso).getTime();
  const next = new Date(now + intervalDays * 86400000);
  return next.toISOString();
}

function clampEase(e: number): number {
  return Math.max(EASE_MIN, e);
}

function nextStatus(
  prevStatus: ReviewStatus,
  rating: Rating,
  newReps: number,
): ReviewStatus {
  if (rating === "again") return "learning";
  if (newReps >= GRAD_REPS) return "learned";
  if (prevStatus === "new") return "learning";
  return prevStatus;
}

export function applyRating(
  prev: ProgressRow | null,
  id: string,
  rating: Rating,
  now: Date = new Date(),
): ProgressRow {
  const base = prev ?? createInitial(id);
  const nowIso = now.toISOString();
  const correct = rating !== "again";
  const prevReps = base.reps;
  const prevEase = base.ease || DEFAULT_EASE;
  const prevInterval = base.interval_days || 0;

  let reps: number;
  let ease: number;
  let interval: number;

  switch (rating) {
    case "again":
      reps = 0;
      ease = clampEase(prevEase - 0.2);
      interval = INITIAL_INTERVAL_FIRST_PASS;
      break;
    case "hard":
      reps = prevReps + 1;
      ease = clampEase(prevEase - 0.15);
      interval = Math.max(
        INITIAL_INTERVAL_FIRST_PASS,
        Math.round((prevInterval || 1) * 1.2),
      );
      break;
    case "good":
      reps = prevReps + 1;
      ease = prevEase;
      interval = Math.max(
        INITIAL_INTERVAL_FIRST_PASS,
        Math.round((prevInterval || 1) * ease),
      );
      break;
    case "easy":
      reps = prevReps + 1;
      ease = clampEase(prevEase + 0.15);
      interval = Math.max(
        2,
        Math.round((prevInterval || 1) * ease * 1.3),
      );
      break;
  }

  return {
    ...base,
    id,
    status: nextStatus(base.status, rating, reps),
    ease,
    interval_days: interval,
    reps,
    due: nextDue(nowIso, interval),
    last_reviewed: nowIso,
    review_count: base.review_count + 1,
    correct_count: base.correct_count + (correct ? 1 : 0),
  };
}

// A card is "due" when it's in the rotation (has a progress row), has
// been reviewed at least once (status !== "new"), and its scheduled
// time has passed. Never-reviewed or reset-to-new cards are unseen,
// not due — they only enter the rotation after the first rating.
export function isDue(row: ProgressRow | null, now: Date = new Date()): boolean {
  if (!row) return false;
  if (row.status === "new") return false;
  return new Date(row.due).getTime() <= now.getTime();
}

// A card is "unseen" when it has no progress row or its row was reset
// to the "new" status (via resetToNew). Both cases mean the Learn-New
// queue should offer it.
export function isUnseen(row: ProgressRow | null | undefined): boolean {
  if (!row) return true;
  return row.status === "new";
}

// Quick-mark a word as "I already know this" — sets status to learned
// with a comfortable future due date so it doesn't ambush new sessions.
// Preserves starred.
export function markLearned(
  prev: ProgressRow | null,
  id: string,
  now: Date = new Date(),
): ProgressRow {
  const intervalDays = 30;
  const due = new Date(now.getTime() + intervalDays * 86400000).toISOString();
  return {
    ...(prev ?? createInitial(id)),
    id,
    status: "learned",
    ease: DEFAULT_EASE,
    interval_days: intervalDays,
    reps: GRAD_REPS,
    due,
    last_reviewed: now.toISOString(),
    review_count: (prev?.review_count ?? 0) + 1,
    correct_count: (prev?.correct_count ?? 0) + 1,
  };
}

// Mark back to "unknown" — removes progress tracking so the card is a
// fresh "new" entry again (will appear in Learn New). The star and the
// story counts stay: they aren't about flashcards.
export function resetToNew(
  prev: ProgressRow | null,
  id: string,
): ProgressRow {
  const nowIso = new Date().toISOString();
  return {
    ...(prev ?? createInitial(id)),
    id,
    status: "new",
    ease: DEFAULT_EASE,
    interval_days: 0,
    reps: 0,
    due: nowIso,
    last_reviewed: "",
    review_count: 0,
    correct_count: 0,
  };
}

// Flip the starred flag only; leaves scheduling fields alone.
export function toggleStarred(
  prev: ProgressRow | null,
  id: string,
): ProgressRow {
  const base = prev ?? createInitial(id);
  return { ...base, starred: !base.starred };
}

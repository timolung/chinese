// Minimal SM-2 variant: ease, interval (days), reps.
// Ratings: again | hard | good | easy
//   again  → reps=0, interval=1,  ease -= 0.20 (floor 1.3)
//   hard   → interval *= 1.2, ease -= 0.15 (floor 1.3)
//   good   → reps++, interval *= ease
//   easy   → reps++, interval *= ease * 1.3, ease += 0.15
// Hard always waits longer than last time, Good longer than Hard, and Easy
// longer than Good.
//
// A right answer before the card is due shows less: the wait grows only from
// the days that had passed, never shrinks, and ease and reps stay.
//
// A card is "learned" once it has reached GRAD_REPS Good or Easy reviews
// without an "Again", which drops it back to "learning".
//
// A learned word whose wait has grown past DONE_AFTER is done: never due again,
// until it is missed somewhere. Hard never gets it there.

import type { ProgressRow, ReviewStatus } from "../data/types.ts";
import { endOfLocalDay } from "./time.ts";

export type Rating = "again" | "hard" | "good" | "easy";

export const DEFAULT_EASE = 2.5;
const EASE_MIN = 1.3;
export const GRAD_REPS = 3; // reps to graduate from "learning" to "learned"
const INITIAL_INTERVAL_FIRST_PASS = 1;
const EASY_BONUS = 1.3;
export const DONE_AFTER = 180; // days
const DAY_MS = 86400000;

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
  const next = new Date(now + intervalDays * DAY_MS);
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

// Days left before the card is due. 0 from the start of the day it is due,
// when "Due today" already offers it.
function daysEarly(row: ProgressRow, now: Date): number {
  const due = new Date(row.due);
  return isUnseen(row) || !(due > endOfLocalDay(now))
    ? 0
    : (due.getTime() - now.getTime()) / DAY_MS;
}

// The wait each right answer gives a card that is due, or new.
function nextIntervals(last: number, ease: number, easyEase: number) {
  const from = last || 1;
  const hard = last
    ? Math.min(DONE_AFTER, Math.max(last + 1, Math.round(last * 1.2)))
    : INITIAL_INTERVAL_FIRST_PASS;
  const good = Math.max(hard + 1, Math.round(from * ease));
  const easy = Math.max(good + 1, Math.round(from * easyEase * EASY_BONUS));
  return { hard, good, easy };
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

  const early = daysEarly(base, now);

  let reps = prevReps;
  let ease = prevEase;
  let interval: number;

  if (rating === "again") {
    reps = 0;
    ease = clampEase(prevEase - 0.2);
    interval = INITIAL_INTERVAL_FIRST_PASS;
  } else if (early > 0) {
    const passed = Math.max(0, prevInterval - early);
    const growth = { hard: 1, good: ease, easy: ease * EASY_BONUS }[rating];
    interval = Math.max(prevInterval, Math.round(passed * growth));
  } else {
    interval = nextIntervals(prevInterval, prevEase, prevEase + 0.15)[rating];
    if (rating === "hard") ease = clampEase(prevEase - 0.15);
    else reps = prevReps + 1;
    if (rating === "easy") ease = prevEase + 0.15;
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

// Known well enough to stop asking (see above). Read off the wait, so nothing
// is saved for it, and whatever shortens the wait brings the word back.
export const isDone = (row: ProgressRow): boolean =>
  row.status === "learned" && row.interval_days > DONE_AFTER;

// A card is "due" when it's in the rotation (has a progress row), has
// been reviewed at least once (status !== "new"), isn't done, and its scheduled
// time has passed. Never-reviewed or reset-to-new cards are unseen,
// not due — they only enter the rotation after the first rating.
export function isDue(row: ProgressRow | null, now: Date = new Date()): boolean {
  if (!row) return false;
  if (row.status === "new" || isDone(row)) return false;
  return new Date(row.due).getTime() <= now.getTime();
}

// A card is "unseen" when it has no progress row or its row was reset
// to the "new" status (via resetToNew). Both cases mean the Learn-New
// queue should offer it.
export function isUnseen(row: ProgressRow | null | undefined): boolean {
  if (!row) return true;
  return row.status === "new";
}

// Bring the next review forward to tomorrow and grow the wait again from
// there, also for a word that was done. Never puts it off; ease, status and counts stay.
export function dueByTomorrow(prev: ProgressRow, now: Date = new Date()): ProgressRow {
  const tomorrow = nextDue(now.toISOString(), 1);
  if (isUnseen(prev) || (!isDone(prev) && new Date(prev.due) <= new Date(tomorrow))) return prev;
  return { ...prev, interval_days: 1, due: tomorrow };
}

// Quick-mark a word as "I already know this" — sets status to learned
// with a due date 30 to 60 days out, so it doesn't ambush new sessions. The
// day depends on the word: marking many at once doesn't make them all due
// together. Preserves starred.
export function markLearned(
  prev: ProgressRow | null,
  id: string,
  now: Date = new Date(),
): ProgressRow {
  let h = 0;
  for (const c of id) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  const intervalDays = 30 + (h % 31);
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

// The wait shown under each rating button: "3d", "2mo", or "done" when the word
// won't be asked again. Empty when the rating leaves the schedule alone.

import type { ProgressRow } from "../data/types.ts";
import { applyRating, isDone, type Rating } from "./sm2.ts";

export type Waits = Record<Rating, string>;

export function formatDays(days: number): string {
  if (days < 30) return `${days}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${Number((days / 365).toFixed(1))}y`;
}

export function waitsFor(
  prev: ProgressRow | null,
  id: string,
  // The rating that would be applied, or null for none.
  applied: (rating: Rating) => Rating | null,
): Waits {
  const wait = (rating: Rating) => {
    const r = applied(rating);
    if (!r) return "";
    const next = applyRating(prev, id, r);
    return isDone(next) ? "done" : formatDays(next.interval_days);
  };
  return { again: wait("again"), hard: wait("hard"), good: wait("good"), easy: wait("easy") };
}

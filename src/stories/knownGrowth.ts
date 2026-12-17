// Pure month-bucketing for the cumulative-Known sparkline. Given the
// current progress snapshot, returns an array of { label, cumulative }
// points covering the most recent N months of activity. Bucketed by
// month of `last_reviewed` when present, else `updated_at`. Rows with
// neither go into a leading "unknown" bucket.
//
// Kept DOM-free and side-effect-free so the renderer is a thin pass-
// through and this function is unit-testable.

import type { Progress, ProgressRow } from "../data/types.ts";

export type GrowthPoint = {
  label: string; // "2026-12" or "?"
  learned: number; // cumulative count where status === "learned"
  newWords: number; // seen through reading or in SRS but NOT yet learned
};

function monthKeyFromIso(iso: string | undefined): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const d = new Date(t);
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${d.getUTCFullYear()}-${m}`;
}

function learnedMonth(row: ProgressRow): string | null {
  return monthKeyFromIso(row.last_reviewed) ?? monthKeyFromIso(row.updated_at);
}

function firstTouchMonth(row: ProgressRow): string | null {
  // First month we have any contact signal for — reading exposure,
  // SRS review, or the row's updated_at.
  const candidates = [row.story_last_seen, row.last_reviewed, row.updated_at]
    .map(monthKeyFromIso)
    .filter((k): k is string => k !== null);
  if (candidates.length === 0) return null;
  candidates.sort();
  return candidates[0];
}

function isNewWordSeen(row: ProgressRow): boolean {
  if (row.status === "learned") return false;
  return (row.story_seen_count ?? 0) > 0 || row.status !== "new";
}

export function deriveGrowthPoints(
  progress: Progress,
  maxMonths = 12,
): GrowthPoint[] {
  // Per-month new additions for each series, then turn into
  // cumulative totals over the trailing window. "newWords" is the
  // count of words seen (via reading or SRS) that have NOT yet been
  // learned — a word that later graduates to "learned" stops counting
  // toward newWords from the current snapshot's perspective.
  const learnedByMonth = new Map<string, number>();
  const newByMonth = new Map<string, number>();
  let unknownLearned = 0;
  let unknownNew = 0;
  for (const row of Object.values(progress)) {
    if (row.status === "learned") {
      const k = learnedMonth(row);
      if (k) learnedByMonth.set(k, (learnedByMonth.get(k) ?? 0) + 1);
      else unknownLearned += 1;
      continue;
    }
    if (isNewWordSeen(row)) {
      const k = firstTouchMonth(row);
      if (k) newByMonth.set(k, (newByMonth.get(k) ?? 0) + 1);
      else unknownNew += 1;
    }
  }
  const allMonths = new Set<string>([
    ...learnedByMonth.keys(),
    ...newByMonth.keys(),
  ]);
  const sortedMonths = Array.from(allMonths).sort();
  const window = sortedMonths.slice(-maxMonths);
  const points: GrowthPoint[] = [];
  let runningLearned = unknownLearned;
  let runningNew = unknownNew;
  if (unknownLearned > 0 || unknownNew > 0) {
    points.push({
      label: "?",
      learned: runningLearned,
      newWords: runningNew,
    });
  }
  for (const m of window) {
    runningLearned += learnedByMonth.get(m) ?? 0;
    runningNew += newByMonth.get(m) ?? 0;
    points.push({
      label: m,
      learned: runningLearned,
      newWords: runningNew,
    });
  }
  return points;
}

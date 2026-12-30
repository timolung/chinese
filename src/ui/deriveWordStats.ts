// Pure derivations for the word stats strip (difficulty, accuracy,
// relative times) from an existing progress row. No new data.

import type { ProgressRow } from "../data/types.ts";
import { isDone } from "../review/sm2.ts";

export type Difficulty = "easy" | "medium" | "hard";

// SM-2 ease starts at 2.5 and drops 0.2 per "Again", 0.15 per "Hard".
export function difficultyOf(ease: number): Difficulty {
  if (ease >= 2.4) return "easy";
  if (ease >= 2.0) return "medium";
  return "hard";
}

const DAY = 86_400_000;

export function relDays(iso: string, now = Date.now()): string {
  const d = Math.round((new Date(iso).getTime() - now) / DAY);
  if (d === 0) return "today";
  if (d === 1) return "tomorrow";
  if (d === -1) return "yesterday";
  return d > 0 ? `in ${d}d` : `${-d}d ago`;
}

export type WordStatsView = {
  reviewed: number;
  right: number;
  wrong: number;
  pct: number;
  difficulty: Difficulty;
  next: string | null; // review: "Next in 3d", or "Done"
  last: string | null;
};

export function wordStats(
  row: ProgressRow | null | undefined,
  now = Date.now(),
): WordStatsView | null {
  if (!row || row.review_count === 0) return null;
  const right = row.correct_count;
  const wrong = row.review_count - right;
  return {
    reviewed: row.review_count,
    right,
    wrong,
    pct: Math.round((right / row.review_count) * 100),
    difficulty: difficultyOf(row.ease),
    next: row.status === "new" ? null : isDone(row) ? "Done" : `Next ${relDays(row.due, now)}`,
    last: row.last_reviewed ? relDays(row.last_reviewed, now) : null,
  };
}

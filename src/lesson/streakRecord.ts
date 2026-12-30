// The longest run of right sentences in any lesson, in one synced row.

import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import { getProgress, updateProgress, useProgress } from "../data/useProgress.ts";

const ROW = "streak:lesson"; // the number is in correct_count

export function recordStreak(longest: number): void {
  if (longest <= (getProgress(ROW)?.correct_count ?? 0)) return;
  updateProgress(ROW, (prev) => ({ ...(prev ?? normalizeProgressRow({ id: ROW })), correct_count: longest }));
}

export const useBestStreak = (): number => useProgress().data[ROW]?.correct_count ?? 0;

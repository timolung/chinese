// What you show on the leaderboard, in two synced progress rows. The
// leaderboard reads them from your backend (?action=profile), so only your
// password can change them. Two rows, so that a device with an old copy can
// save its totals without bringing back an old name.

import { readData, writeData } from "../data/rowData.ts";
import type { ProgressRow } from "../data/types.ts";
import { getProgress, useProgress } from "../data/useProgress.ts";

const NAME_ROW = "profile:name";
const STATS_ROW = "profile:stats";

export type GameStats = [score: number, ms: number, avgMs: number]; // 0 = none
export type LevelStats = { learned: number; timed: GameStats; lookalikes: GameStats };
export type Stats = {
  streak: number;
  longest: number;
  lastDay: string; // last active day, "" if none
  sentences: number;
  stories: number;
  lessons: number;
  perfect: number;
  great: number;
  overall: LevelStats;
  levels: Record<string, LevelStats>; // 1 to 7, without the empty ones
};

// `joining`: the leaderboard hasn't accepted the name yet. Until then `was`,
// if any, is the one listed. null: not on the leaderboard.
export type Username = { name: string; joining?: true; was?: string } | null;

const usernameIn = (row: ProgressRow | null | undefined): Username => {
  const saved = readData<NonNullable<Username>>(row);
  return saved?.name ? saved : null;
};
export const readUsername = () => usernameIn(getProgress(NAME_ROW));
export const saveUsername = (username: Username) => writeData(NAME_ROW, username);

export function useUsername(): Username {
  const { data } = useProgress();
  return usernameIn(data[NAME_ROW]);
}

export function saveStats(stats: Stats): void {
  if (getProgress(STATS_ROW)?.data !== JSON.stringify(stats)) writeData(STATS_ROW, stats);
}

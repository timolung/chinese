// Daily activity log: one synced progress row per local day,
// "day:YYYY-MM-DD", carrying cards_done / sentences_done. A row's
// existence marks the day active (streaks); counts feed the Profile
// charts. Rides the normal progress sync, so it works across devices.

import { useMemo } from "react";
import { normalizeProgressRow } from "./normalizeProgressRow.ts";
import { updateProgress, useProgress } from "./useProgress.ts";
import { computeStreaks, localDateKey } from "./streak.ts";

export const DAY_ID_PREFIX = "day:";

// "story" and "drill" only mark the day active.
export type ActivityKind = "card" | "sentence" | "story" | "drill";

export type DayActivity = { cards: number; sentences: number };

export function recordActivity(kind: ActivityKind): void {
  const id = DAY_ID_PREFIX + localDateKey();
  updateProgress(id, (prev) => {
    const row = prev ?? normalizeProgressRow({ id });
    const cards = row.cards_done ?? 0;
    const sentences = row.sentences_done ?? 0;
    return {
      ...row,
      id,
      cards_done: kind === "card" ? cards + 1 : cards,
      sentences_done: kind === "sentence" ? sentences + 1 : sentences,
    };
  });
}

export function useActivity(): {
  days: Map<string, DayActivity>;
  current: number;
  longest: number;
  today: string;
} {
  const { data } = useProgress();
  const today = localDateKey();
  return useMemo(() => {
    const days = new Map<string, DayActivity>();
    for (const [id, row] of Object.entries(data)) {
      if (!id.startsWith(DAY_ID_PREFIX)) continue;
      days.set(id.slice(DAY_ID_PREFIX.length), {
        cards: row.cards_done ?? 0,
        sentences: row.sentences_done ?? 0,
      });
    }
    return { days, today, ...computeStreaks(days.keys(), today) };
  }, [data, today]);
}

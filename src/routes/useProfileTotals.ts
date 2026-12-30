// Everything the Profile page counts, and the part of it that members show on
// the leaderboard. One place for both, so they can't disagree.

import { useMemo } from "react";
import { useActivity } from "../data/activity.ts";
import { useProgress } from "../data/useProgress.ts";
import { gameRecord, type GameName } from "../games/scores.ts";
import type { GameStats, LevelStats, Stats } from "../leaderboard/publicProfile.ts";
import { useLessons } from "../lesson/lessons.ts";
import { useWordTotals } from "../profile/useWordTotals.ts";
import { useStoriesRead } from "../stories/useStoriesRead.ts";

const LEVELS = [1, 2, 3, 4, 5, 6, 7];

export function useProfileTotals() {
  const { data } = useProgress();
  const activity = useActivity();
  const words = useWordTotals();
  const { read } = useStoriesRead();
  const allLessons = useLessons();

  return useMemo(() => {
    const lessons = allLessons.filter((l) => l.completed && !l.marked);
    const awarded = (award: "perfect" | "great") =>
      lessons.filter((l) => l.results?.award === award).length;
    let sentences = 0;
    for (const d of activity.days.values()) sentences += d.sentences;
    const totals = {
      ...words,
      sentences,
      stories: read.size,
      lessons: lessons.length,
      perfect: awarded("perfect"),
      great: awarded("great"),
    };

    const game = (name: GameName, level?: number): GameStats => {
      const { score, ms, avg } = gameRecord(data, name, level);
      return [score, ms, avg];
    };
    const at = (learned: number, level?: number): LevelStats => ({
      learned,
      timed: game("timed", level),
      lookalikes: game("lookalikes", level),
    });
    const levels: Stats["levels"] = {};
    for (const level of LEVELS) {
      const stats = at(words.learnedAt[level] ?? 0, level);
      if (stats.learned || stats.timed[0] || stats.lookalikes[0]) levels[level] = stats;
    }
    const stats: Stats = {
      streak: activity.current,
      longest: activity.longest,
      lastDay: [...activity.days.keys()].sort().at(-1) ?? "",
      sentences,
      stories: totals.stories,
      lessons: totals.lessons,
      perfect: totals.perfect,
      great: totals.great,
      overall: at(words.learned),
      levels,
    };
    const records = {
      timed: gameRecord(data, "timed"),
      lookalikes: gameRecord(data, "lookalikes"),
      selectAll: gameRecord(data, "selectAll"),
    };
    return { totals, records, activity, stats };
  }, [data, activity, words, read, allLessons]);
}

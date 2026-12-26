// Who comes where on the leaderboard. Pure.

import { addDays } from "../data/streak.ts";
import type { Member } from "./api.ts";
import type { GameStats } from "./publicProfile.ts";

export type Measure = "words" | "streak" | "stories" | "lessons" | "timed" | "lookalikes";
export type Choice = {
  measure: Measure;
  level: number; // 1 to 7, 0 = overall; for words and games
};
export type Ranked = { member: Member; rank: number };

type Game = "timed" | "lookalikes";
export const isGame = (m: Measure): m is Game => m === "timed" || m === "lookalikes";
export const hasLevels = (m: Measure) => isGame(m) || m === "words";

const TOP = 10;

// A saved streak would last forever after someone stops. Two days, not one,
// to allow for time zones.
export const streakNow = ({ stats }: Member, today: string) =>
  stats.lastDay >= addDays(today, -2) ? stats.streak : 0;

// Most right first, then the faster. Scores from before times were kept have
// none, and come last among equals.
const gameOrder = ([score, ms]: GameStats) => [-score, ms || Infinity];

// The best score at a level, which harder levels count for too: a game with only
// HSK 7 words is also one of HSK 6+. All count for HSK 1+, also those from
// before levels were kept, which are only in the overall record.
export function gameStats({ stats }: Member, game: Game, level: number): GameStats {
  if (level <= 1) return stats.overall[game];
  return Object.entries(stats.levels)
    .filter(([n]) => Number(n) >= level)
    .map(([, part]) => part[game])
    .reduce((a, b) => (compare(gameOrder(b), gameOrder(a)) < 0 ? b : a), [0, 0, 0]);
}

// Lowest first, the second number deciding between equal first ones. null:
// nothing to rank.
function orderBy(member: Member, choice: Choice, today: string): number[] | null {
  const { measure, level } = choice;
  const { stats } = member;
  const most = (n: number) => (n > 0 ? [-n] : null);
  if (measure === "streak") return most(streakNow(member, today));
  if (measure === "stories" || measure === "lessons") return most(stats[measure]);
  if (measure === "words")
    return most((level ? stats.levels[level]?.learned : stats.overall.learned) ?? 0);
  const game = gameStats(member, measure, level);
  return game[0] > 0 ? gameOrder(game) : null;
}

const compare = (a: number[], b: number[]) =>
  a[0] !== b[0] ? a[0] - b[0] : (a[1] ?? 0) === (b[1] ?? 0) ? 0 : (a[1] ?? 0) - (b[1] ?? 0);

// The top 10, plus the viewer's own row with its real rank if they are below.
// The viewer comes first among equals, so a long tie can't push them out.
export function ranking(
  members: Member[],
  choice: Choice,
  isViewer: (m: Member) => boolean,
  today: string,
): { rows: Ranked[]; mine: Ranked | null } {
  const sorted = members
    .flatMap((member) => {
      const order = orderBy(member, choice, today);
      return order ? [{ member, order }] : [];
    })
    .sort(
      (a, b) =>
        compare(a.order, b.order) ||
        Number(isViewer(b.member)) - Number(isViewer(a.member)) ||
        a.member.name.localeCompare(b.member.name),
    );
  const all: Ranked[] = [];
  sorted.forEach(({ member, order }, i) => {
    const tied = i > 0 && compare(sorted[i - 1].order, order) === 0;
    all.push({ member, rank: tied ? all[i - 1].rank : i + 1 });
  });
  const mine = all.find((r) => isViewer(r.member)) ?? null;
  const top = all.slice(0, TOP);
  return { rows: mine && !top.includes(mine) ? [...top, mine] : top, mine };
}

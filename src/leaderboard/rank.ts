// Who comes where on the leaderboard. Pure.

import { addDays } from "../data/streak.ts";
import type { Member } from "./api.ts";

export type Measure = "words" | "streak" | "stories" | "lessons" | "timed" | "lookalikes";
export type Choice = {
  measure: Measure;
  speed: boolean; // for Timed: by average time instead of score
  level: number; // 1 to 7, 0 = overall; for words and games
};
export type Ranked = { member: Member; rank: number };

export const isGame = (m: Measure): m is "timed" | "lookalikes" =>
  m === "timed" || m === "lookalikes";
// Look-alikes gives everyone the same minute, so its score is the speed.
export const bySpeed = ({ measure, speed }: Choice) => speed && measure === "timed";
export const hasLevels = (m: Measure) => isGame(m) || m === "words";

const TOP = 10;

// A saved streak would last forever after someone stops. Two days, not one,
// to allow for time zones.
export const streakNow = ({ stats }: Member, today: string) =>
  stats.lastDay >= addDays(today, -2) ? stats.streak : 0;

// Lowest first, the second number deciding between equal first ones. null:
// nothing to rank.
function orderBy(member: Member, choice: Choice, today: string): number[] | null {
  const { measure, level } = choice;
  const { stats } = member;
  const most = (n: number) => (n > 0 ? [-n] : null);
  if (measure === "streak") return most(streakNow(member, today));
  if (measure === "stories" || measure === "lessons") return most(stats[measure]);
  const part = level ? stats.levels[level] : stats.overall;
  if (!part) return null;
  if (measure === "words") return most(part.learned);
  const [score, ms, avg] = part[measure];
  if (bySpeed(choice)) return avg > 0 ? [avg] : null;
  // Scores from before times were kept have none, and come last among equals.
  return score > 0 ? [-score, ms || Infinity] : null;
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

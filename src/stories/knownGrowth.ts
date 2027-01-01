// The two lines of the growth chart, day by day: words learned, and words seen
// (in a story or on a flashcard) but not learned yet. Pure.
//
// Worked out from the words as they are now, as no history is kept. So a
// learned word counts from its last review, and a word that was new before it
// was learned no longer shows as new.

import { addDays, localDateKey } from "../data/streak.ts";
import { readData } from "../data/rowData.ts";
import type { Progress, ProgressRow } from "../data/types.ts";

export type GrowthPoint = { day: string; learned: number; newWords: number };

function dayOf(iso: string | undefined): string | null {
  const d = new Date(iso || NaN);
  return Number.isNaN(d.getTime()) ? null : localDateKey(d);
}

// A word jumped over has no review, and its row can be saved again later for something else.
const jumpDay = (row: ProgressRow) => {
  const jump = readData<{ jump?: number }>(row)?.jump;
  return jump ? localDateKey(new Date(jump)) : null;
};

const learnedDay = (row: ProgressRow) => dayOf(row.last_reviewed) ?? jumpDay(row) ?? dayOf(row.updated_at);

const firstSeenDay = (row: ProgressRow) =>
  [row.story_last_seen, row.last_reviewed, row.updated_at]
    .map(dayOf)
    .filter((d) => d !== null)
    .sort()[0] ?? null;

const isSeen = (row: ProgressRow) => (row.story_seen_count ?? 0) > 0 || row.status !== "new";

// Every day from the one before the first word, so the lines start from what
// was there already, up to today. At most `maxDays` back.
export function deriveGrowthPoints(
  progress: Progress,
  today = localDateKey(),
  maxDays = 365,
): GrowthPoint[] {
  const added = new Map<string, { learned: number; newWords: number }>(); // "" = no date
  for (const row of Object.values(progress)) {
    if (!isSeen(row)) continue;
    const learned = row.status === "learned";
    const found = (learned ? learnedDay(row) : firstSeenDay(row)) ?? "";
    const day = found > today ? today : found; // another device's clock
    const n = added.get(day) ?? { learned: 0, newWords: 0 };
    n[learned ? "learned" : "newWords"]++;
    added.set(day, n);
  }
  if (added.size === 0) return [];

  const first = [...added.keys()].filter((day) => day !== "").sort()[0] ?? today;
  const oldest = addDays(today, -maxDays);
  const start = addDays(first, -1) > oldest ? addDays(first, -1) : oldest;
  const now = { learned: 0, newWords: 0 };
  const add = (n: typeof now | undefined) => {
    now.learned += n?.learned ?? 0;
    now.newWords += n?.newWords ?? 0;
  };
  for (const [day, n] of added) if (day <= start) add(n);
  const points = [{ day: start, ...now }];
  for (let day = addDays(start, 1); day <= today; day = addDays(day, 1)) {
    add(added.get(day));
    points.push({ day, ...now });
  }
  return points;
}

// `x` counts in points; a crossing lies between two of them.
export type GrowthRun = {
  learnedOnTop: boolean;
  points: { x: number; learned: number; newWords: number }[];
};

// The lines cut where they cross, so each part has one of them on top
// throughout and the area between can take its color.
export function splitAtCrossings(
  points: Pick<GrowthPoint, "learned" | "newWords">[],
): GrowthRun[] {
  const runs: GrowthRun[] = [];
  points.forEach(({ learned, newWords }, x) => {
    const point = { x, learned, newWords };
    const lead = learned - newWords;
    const run = runs.at(-1);
    if (!run) {
      runs.push({ learnedOnTop: lead >= 0, points: [point] });
    } else if (lead === 0 || lead > 0 === run.learnedOnTop) {
      run.points.push(point);
    } else {
      const prev = points[x - 1];
      const before = prev.learned - prev.newWords;
      const part = before / (before - lead);
      const level = prev.learned + part * (learned - prev.learned);
      const crossing = { x: x - 1 + part, learned: level, newWords: level };
      run.points.push(crossing);
      runs.push({ learnedOnTop: lead > 0, points: [crossing, point] });
    }
  });
  return runs;
}

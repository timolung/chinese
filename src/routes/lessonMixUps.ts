// Pairs the learner mixed up, in part 4 of a lesson: up to three take the place of
// one of its cards each. In the run they are "mixup:<pair>", which an older version of
// the app passes over like a card for a word that is gone.

import type { Run } from "../lesson/engine.ts";
import { pairId, type Pair } from "../mix-ups/pairs.ts";

const MOST = 3;
const EVERY = 3; // the third card, the sixth and the ninth
const PREFIX = "mixup:";

export function withMixUps(run: Run, due: Pair[]): Run {
  if (!run.partFour) return run;
  const left = [...run.partFour.left];
  const room = Math.min(MOST, Math.floor(left.length / EVERY));
  due.slice(0, room).forEach((pair, i) => (left[(i + 1) * EVERY - 1] = PREFIX + pairId(pair)));
  return { ...run, partFour: { ...run.partFour, left } };
}

export const mixUpAt = (card: string, due: Pair[]): Pair | undefined =>
  due.find((pair) => card === PREFIX + pairId(pair));

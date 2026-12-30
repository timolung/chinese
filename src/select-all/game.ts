// A game of Select all: rounds until the lives are gone or nothing is left to
// ask. No clock. Pure.

import { tally } from "../games/lives.ts";
import type { Round } from "./rounds.ts";

export const RIGHT_PER_LIFE = 10;

export type Answer = { round: Round; right: boolean; ms: number };

export const livesLeft = (answers: Answer[]): number =>
  tally(answers.map((a) => a.right), { perLife: RIGHT_PER_LIFE }).lives;

export const rightCount = (answers: Answer[]): number => answers.filter((a) => a.right).length;

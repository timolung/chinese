// The fire of a lesson: right answers in a row, whatever was asked, and what a miss
// costs. How it looks is in flames/.

import type { Outcome } from "./engine.ts";

export type Fire = { row: number; best: number }; // best: the longest in this lesson
type OldFire = { level: number; toward: number }; // lessons begun before 2026-12-30
export type SavedFire = Fire | OldFire;

// A flame, a burning bar, a beam, a white gold beam.
const STAGES_AT = [5, 10, 15, 20];
const CLOSE_COSTS = 5;

export const stageOf = (row: number): number => STAGES_AT.filter((at) => row >= at).length;

export function fireOf(saved: SavedFire | undefined): Fire {
  if (!saved) return { row: 0, best: 0 };
  if ("row" in saved) return { row: saved.row, best: saved.best ?? saved.row };
  const row = (saved.level ? 2 + 3 * saved.level : 0) + (saved.toward || 0);
  return { row, best: row };
}

// A check or a question: right or not.
export const afterQuestion = (saved: SavedFire | undefined, right: boolean): Fire =>
  afterSentence(saved, right ? "correct" : "miss");

export function afterSentence(saved: SavedFire | undefined, outcome: Outcome): Fire {
  const { row, best } = fireOf(saved);
  if (outcome === "correct") return { row: row + 1, best: Math.max(best, row + 1) };
  return { row: outcome === "miss" ? 0 : Math.max(0, row - CLOSE_COSTS), best };
}

// Again, Hard, then Good and Easy. Hard was remembered, but not well: it neither
// adds nor costs. Not knowing a new word at first sight is no miss.
export function afterCard(saved: SavedFire | undefined, outcome: Outcome, firstLook = false): SavedFire | undefined {
  return outcome === "partial" || (outcome === "miss" && firstLook) ? saved : afterSentence(saved, outcome);
}

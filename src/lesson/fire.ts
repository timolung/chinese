// The fire of a lesson: right sentences in a row, and what a miss costs. How it
// looks is in flames/.

import type { Outcome } from "./engine.ts";

export type Fire = { row: number; best: number }; // best: the longest in this lesson
type OldFire = { level: number; toward: number }; // lessons begun before 2026-12-30
export type SavedFire = Fire | OldFire;

// A flame, a burning bar, a beam, a golden beam.
const STAGES_AT = [5, 10, 15, 20];
const CLOSE_COSTS = 3;
const MISSED_COSTS = 5; // by your own judgment

export const stageOf = (row: number): number => STAGES_AT.filter((at) => row >= at).length;
export const isNextStage = (row: number): boolean => row > STAGES_AT[0] && STAGES_AT.includes(row + 1);

export function fireOf(saved: SavedFire | undefined): Fire {
  if (!saved) return { row: 0, best: 0 };
  if ("row" in saved) return { row: saved.row, best: saved.best ?? saved.row };
  const row = (saved.level ? 2 + 3 * saved.level : 0) + (saved.toward || 0);
  return { row, best: row };
}

// Only what the app itself finds wrong puts it out. If your own "Missed" did too,
// it would pay to tap "Got it".
export function afterSentence(saved: SavedFire | undefined, outcome: Outcome, judgedByApp: boolean): Fire {
  const { row, best } = fireOf(saved);
  if (outcome === "correct") return { row: row + 1, best: Math.max(best, row + 1) };
  if (outcome === "miss" && judgedByApp) return { row: 0, best };
  return { row: Math.max(0, row - (outcome === "miss" ? MISSED_COSTS : CLOSE_COSTS)), best };
}

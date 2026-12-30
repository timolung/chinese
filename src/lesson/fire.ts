import type { Outcome } from "./engine.ts";

export const TOP_LEVEL = 5;
const BLAZE_AT = 15; // right in a row

// `row` is right answers since the last miss, which a level alone can't tell:
// a miss makes the fire smaller, not dead. Older saved lessons don't have it.
export type Fire = { level: number; toward: number; row?: number };

// Right answers in a row from this level to the next.
export const neededFrom = (level: number): number => (level ? 3 : 4);

export const isBlazing = (fire: Fire | undefined): boolean => (fire?.row ?? 0) >= BLAZE_AT;

export function afterSentence(fire: Fire | undefined, outcome: Outcome): Fire {
  const { level, toward, row = toward } = fire ?? { level: 0, toward: 0 };
  if (outcome !== "correct")
    return { level: Math.max(0, level - (outcome === "partial" ? 1 : 2)), toward: 0, row: 0 };
  if (level === TOP_LEVEL) return { level, toward: 0, row: row + 1 };
  return toward + 1 >= neededFrom(level)
    ? { level: level + 1, toward: 0, row: row + 1 }
    : { level, toward: toward + 1, row: row + 1 };
}

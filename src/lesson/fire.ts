import type { Outcome } from "./engine.ts";

export type Fire = { level: number; toward: number };

export function afterSentence(fire: Fire | undefined, outcome: Outcome): Fire {
  const { level, toward } = fire ?? { level: 0, toward: 0 };
  if (outcome !== "correct")
    return { level: Math.max(0, level - (outcome === "partial" ? 1 : 2)), toward: 0 };
  if (level === 5) return { level, toward: 0 };
  return toward + 1 >= (level ? 3 : 5)
    ? { level: level + 1, toward: 0 }
    : { level, toward: toward + 1 };
}

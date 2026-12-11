// Build a review queue from the vocab + progress + chosen mode.

import type { ProgressRow, Vocab } from "../data/types.ts";
import { isDue } from "./sm2.ts";

export type ReviewMode =
  | { kind: "due" }
  | { kind: "new"; limit: number }
  | { kind: "starred" }
  | { kind: "section"; section: string };

export function buildQueue(
  vocab: Vocab[],
  progress: Record<string, ProgressRow>,
  mode: ReviewMode,
  now: Date = new Date(),
): string[] {
  switch (mode.kind) {
    case "due":
      return vocab
        .filter((v) => isDue(progress[v.id] ?? null, now))
        .map((v) => v.id);
    case "new": {
      const newOnly = vocab.filter((v) => !progress[v.id]);
      return newOnly.slice(0, Math.max(1, mode.limit)).map((v) => v.id);
    }
    case "starred":
      return vocab
        .filter((v) => progress[v.id]?.starred)
        .filter((v) => isDue(progress[v.id] ?? null, now))
        .map((v) => v.id);
    case "section": {
      const scope = vocab.filter((v) => v.section === mode.section);
      return scope
        .filter((v) => isDue(progress[v.id] ?? null, now))
        .map((v) => v.id);
    }
  }
}

export function countDue(
  vocab: Vocab[],
  progress: Record<string, ProgressRow>,
  now: Date = new Date(),
): { total: number; byStatus: Record<string, number> } {
  let total = 0;
  const byStatus: Record<string, number> = {
    new: 0,
    learning: 0,
    learned: 0,
  };
  for (const v of vocab) {
    const p = progress[v.id] ?? null;
    if (!isDue(p, now)) continue;
    total++;
    const key = p?.status ?? "new";
    byStatus[key] = (byStatus[key] ?? 0) + 1;
  }
  return { total, byStatus };
}

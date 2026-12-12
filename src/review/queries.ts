// Build a review queue from the vocab + progress + chosen mode.

import type { ProgressRow, Vocab } from "../data/types.ts";
import { isDue, isUnseen } from "./sm2.ts";

export type ReviewMode =
  | { kind: "due" }
  | { kind: "new"; limit: number }
  | { kind: "starred" }
  | { kind: "section"; section: string };

const SECTION_SESSION_CAP = 20;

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
      const newOnly = vocab.filter((v) => isUnseen(progress[v.id]));
      return newOnly.slice(0, Math.max(1, mode.limit)).map((v) => v.id);
    }
    case "starred":
      return vocab
        .filter((v) => progress[v.id]?.starred)
        .filter((v) => isDue(progress[v.id] ?? null, now))
        .map((v) => v.id);
    case "section": {
      // Due cards in the section first, then unseen, capped so a huge
      // section (e.g. actions-common with 343 words) doesn't produce
      // an endless session.
      const scope = vocab.filter((v) => v.section === mode.section);
      const due = scope.filter((v) => isDue(progress[v.id] ?? null, now));
      const unseen = scope.filter((v) => isUnseen(progress[v.id]));
      return [...due, ...unseen]
        .slice(0, SECTION_SESSION_CAP)
        .map((v) => v.id);
    }
  }
}

export type SectionCounts = {
  due: number;
  unseen: number;
  learning: number;
  learned: number;
  total: number;
};

export function countSection(
  vocab: Vocab[],
  progress: Record<string, ProgressRow>,
  section: string,
  now: Date = new Date(),
): SectionCounts {
  let due = 0;
  let unseen = 0;
  let learning = 0;
  let learned = 0;
  let total = 0;
  for (const v of vocab) {
    if (v.section !== section) continue;
    total++;
    const p = progress[v.id] ?? null;
    if (isUnseen(p)) unseen++;
    else if (p?.status === "learned") learned++;
    else if (p?.status === "learning") learning++;
    if (isDue(p, now)) due++;
  }
  return { due, unseen, learning, learned, total };
}

export function countAllSections(
  vocab: Vocab[],
  progress: Record<string, ProgressRow>,
  sections: string[],
  now: Date = new Date(),
): Record<string, SectionCounts> {
  const out: Record<string, SectionCounts> = {};
  for (const s of sections) out[s] = countSection(vocab, progress, s, now);
  return out;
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

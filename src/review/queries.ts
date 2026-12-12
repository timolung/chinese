// Build a review queue from the vocab + progress + chosen mode.

import type { ProgressRow, Vocab } from "../data/types.ts";
import { isDue, isUnseen } from "./sm2.ts";

// A "learned" scope lets the user re-practise words they've already
// graduated without disturbing SM-2 scheduling. Optional `section`
// and `hsk_level` narrow the scope.
export type LearnedScope = {
  section?: string;
  hsk_level?: 1 | 2 | 3;
};

export type ReviewMode =
  | { kind: "due" }
  | { kind: "new"; limit: number }
  | { kind: "starred" }
  | { kind: "section"; section: string }
  | { kind: "learned"; scope?: LearnedScope }
  | { kind: "starred-all" };

const SECTION_SESSION_CAP = 20;
export const PRACTICE_SESSION_CAP = 20;

// Fisher–Yates shuffle. New array, original untouched.
function shuffle<T>(arr: readonly T[]): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function matchesScope(v: Vocab, scope: LearnedScope | undefined): boolean {
  if (!scope) return true;
  if (scope.section && v.section !== scope.section) return false;
  if (scope.hsk_level && v.hsk_level !== scope.hsk_level) return false;
  return true;
}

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
    case "learned": {
      const picks = vocab.filter((v) => {
        const p = progress[v.id];
        if (p?.status !== "learned") return false;
        return matchesScope(v, mode.scope);
      });
      return shuffle(picks).slice(0, PRACTICE_SESSION_CAP).map((v) => v.id);
    }
    case "starred-all": {
      const picks = vocab.filter((v) => progress[v.id]?.starred);
      return shuffle(picks).slice(0, PRACTICE_SESSION_CAP).map((v) => v.id);
    }
  }
}

export function countLearned(
  vocab: Vocab[],
  progress: Record<string, ProgressRow>,
  scope?: LearnedScope,
): number {
  let n = 0;
  for (const v of vocab) {
    if (progress[v.id]?.status !== "learned") continue;
    if (!matchesScope(v, scope)) continue;
    n++;
  }
  return n;
}

export function countStarred(
  vocab: Vocab[],
  progress: Record<string, ProgressRow>,
): number {
  let n = 0;
  for (const v of vocab) if (progress[v.id]?.starred) n++;
  return n;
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

// Build a review queue from the vocab + progress + chosen mode.

import type { ProgressRow, Vocab } from "../data/types.ts";
import { isDue, isUnseen } from "./sm2.ts";

// A "learned" scope lets the user re-practise words they've already
// graduated without disturbing SM-2 scheduling. Optional `section`
// and `hsk_level` narrow the scope.
export type LearnedScope = {
  section?: string;
  // HSK 3.0 levels; vocab currently holds 1–3 but the scope accepts
  // 4–7 so the Review UI can offer higher-tier practice ahead of
  // data landing. 7 represents the merged "7+" tier.
  hsk_level?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
};

export type ReviewMode =
  | { kind: "due" }
  | { kind: "new"; limit: number }
  | { kind: "section"; section: string }
  | { kind: "learned"; scope?: LearnedScope }
  | { kind: "starred-all" }
  | { kind: "learning" };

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

// Learn-new order: HSK level, then word frequency (most common first).
// vocab.json is alphabetical within a level (the official list order),
// which made a session all "b" words. Cached per vocab array.
const learnOrderCache = new WeakMap<Vocab[], Vocab[]>();
export function learnOrder(vocab: Vocab[]): Vocab[] {
  let out = learnOrderCache.get(vocab);
  if (!out) {
    out = [...vocab].sort(
      (a, b) =>
        a.hsk_level - b.hsk_level ||
        (a.freq_rank ?? Infinity) - (b.freq_rank ?? Infinity),
    );
    learnOrderCache.set(vocab, out);
  }
  return out;
}

export function buildQueue(
  vocab: Vocab[],
  progress: Record<string, ProgressRow>,
  mode: ReviewMode,
  now: Date = new Date(),
  opts: { limit?: number } = {},
): string[] {
  const practiceLimit = opts.limit ?? PRACTICE_SESSION_CAP;
  switch (mode.kind) {
    case "due":
      return vocab
        .filter((v) => isDue(progress[v.id] ?? null, now))
        .map((v) => v.id);
    case "new": {
      const unseen = learnOrder(vocab).filter((v) => isUnseen(progress[v.id]));
      if (unseen.length === 0) return [];
      const limit = Math.max(1, mode.limit);
      // Anchor: most common unlearned word at the earliest HSK level.
      const anchor = unseen[0]!;
      const picked = new Set<string>();
      const result: Vocab[] = [];
      // Phase 1: pack same-section words first (learnOrder keeps
      // same-level, most-common-first ordering within the section).
      if (anchor.section) {
        for (const v of unseen) {
          if (v.section !== anchor.section) continue;
          result.push(v);
          picked.add(v.id);
          if (result.length >= limit) break;
        }
      } else {
        result.push(anchor);
        picked.add(anchor.id);
      }
      // Phase 2: thin-section fallback — fill with next unlearned
      // words in learn order regardless of section.
      if (result.length < limit) {
        for (const v of unseen) {
          if (picked.has(v.id)) continue;
          result.push(v);
          picked.add(v.id);
          if (result.length >= limit) break;
        }
      }
      return result.map((v) => v.id);
    }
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
      return shuffle(picks).slice(0, practiceLimit).map((v) => v.id);
    }
    case "starred-all": {
      const picks = vocab.filter((v) => progress[v.id]?.starred);
      return shuffle(picks).slice(0, practiceLimit).map((v) => v.id);
    }
    case "learning": {
      const picks = vocab.filter(
        (v) => progress[v.id]?.status === "learning",
      );
      return shuffle(picks).slice(0, practiceLimit).map((v) => v.id);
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

export type AnchorInfo = {
  id: string;
  section: string | undefined;
  hskLevel: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  // Count of unseen words in the anchor's section (across all HSK
  // levels). Useful for UI copy ("food · 23 unseen in section").
  sectionUnseen: number;
};

// The word that will become the first card of the next "learn new"
// session. Null when nothing is unseen. Keeping this cheap-and-pure
// so UI can call it inside useMemo.
export function predictedAnchor(
  vocab: Vocab[],
  progress: Record<string, ProgressRow>,
): AnchorInfo | null {
  let anchor: Vocab | null = null;
  for (const v of learnOrder(vocab)) {
    if (isUnseen(progress[v.id])) {
      anchor = v;
      break;
    }
  }
  if (!anchor) return null;
  let sectionUnseen = 0;
  if (anchor.section) {
    for (const v of vocab) {
      if (v.section === anchor.section && isUnseen(progress[v.id])) {
        sectionUnseen++;
      }
    }
  }
  return {
    id: anchor.id,
    section: anchor.section,
    hskLevel: anchor.hsk_level,
    sectionUnseen,
  };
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

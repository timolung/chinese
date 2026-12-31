// (word) → Vocab if the learner doesn't know it yet (not learned/learning),
// else null. Used for the hints on tiles and
// choices, and the dotted line under new words of a question.

import { useMemo } from "react";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import type { Vocab } from "../data/types.ts";

export function useUnfamiliar(): (word: string) => Vocab | null {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  return useMemo(() => {
    const byHead = new Map<string, Vocab>();
    for (const v of vocab) byHead.set(v.simplified, v);
    return (word: string) => {
      const v = byHead.get(word);
      if (!v) return null;
      const st = progress[v.id]?.status;
      return st === "learned" || st === "learning" ? null : v;
    };
  }, [vocab, progress]);
}

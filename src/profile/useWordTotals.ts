// Learned / learning / starred over vocab ids only (ignores day:,
// story:, video: rows), and learned at each HSK level.

import { useMemo } from "react";
import { useVocab } from "../data/useVocab.ts";
import { useProgress } from "../data/useProgress.ts";

export function useWordTotals(): {
  learned: number;
  learning: number;
  starred: number;
  learnedAt: Record<number, number>;
} {
  const vocab = useVocab();
  const { data } = useProgress();
  return useMemo(() => {
    let learned = 0;
    let learning = 0;
    let starred = 0;
    const learnedAt: Record<number, number> = {};
    for (const v of vocab) {
      const p = data[v.id];
      if (!p) continue;
      if (p.status === "learned") {
        learned++;
        learnedAt[v.hsk_level] = (learnedAt[v.hsk_level] ?? 0) + 1;
      } else if (p.status === "learning") learning++;
      if (p.starred) starred++;
    }
    return { learned, learning, starred, learnedAt };
  }, [vocab, data]);
}

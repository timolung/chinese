// The saved Games filter, and the words it leaves.

import { useCallback, useMemo, useState } from "react";
import type { Vocab } from "../data/types.ts";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import { NO_FILTER, wordsFor, type GameFilter } from "./filter.ts";

const KEY = "games.filter.v1";

function saved(): GameFilter {
  try {
    return { ...NO_FILTER, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return NO_FILTER;
  }
}

export function useGameFilter(): {
  filter: GameFilter;
  setFilter: (filter: GameFilter) => void;
  words: Vocab[];
} {
  const [filter, set] = useState(saved);
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const words = useMemo(() => wordsFor(filter, vocab, progress), [filter, vocab, progress]);
  const setFilter = useCallback((next: GameFilter) => {
    set(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* not saved */
    }
  }, []);
  return { filter, setFilter, words };
}

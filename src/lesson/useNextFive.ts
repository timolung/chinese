// The next words to learn as they are now, for whatever starts or shows them.

import { useMemo } from "react";
import { useProgress } from "../data/useProgress.ts";
import { useVocab, wordId } from "../data/useVocab.ts";
import { wordIdsOf } from "./lessonRows.ts";
import { pathLessons, yourWords } from "./nextFive.ts";
import { inProgress, useLessonRuns } from "./runStore.ts";

// path: the next lesson's words. yours: all starred words not met yet.
export function useNextFive(): { path: string[]; yours: string[] } {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const runs = useLessonRuns((s) => s.runs);
  return useMemo(() => {
    const going = Object.keys(runs).filter((id) => inProgress(runs, id));
    const busy = new Set(going.flatMap(wordIdsOf).map(wordId));
    return {
      path: pathLessons(vocab, progress, busy, 1)[0] ?? [],
      yours: yourWords(vocab, progress, busy),
    };
  }, [vocab, progress, runs]);
}

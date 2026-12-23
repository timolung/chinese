// Start a lesson on the words "Learn 5 new" would pick right now.

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import { buildQueue } from "../review/queries.ts";
import { NEW_BATCH } from "../review/sizeSetting.ts";
import { createLesson } from "./lessons.ts";
import { useLessonRuns } from "./runStore.ts";

export const LESSON_PATH = "/review/lessons/session";

export function useNewLesson(): { available: boolean; start: () => void } {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const navigate = useNavigate();
  const open = useLessonRuns((s) => s.open);
  const wordIds = useMemo(
    () => buildQueue(vocab, progress, { kind: "new", limit: NEW_BATCH }),
    [vocab, progress],
  );
  return {
    available: wordIds.length > 0,
    start() {
      if (wordIds.length === 0) return;
      open(createLesson(wordIds));
      navigate(LESSON_PATH);
    },
  };
}

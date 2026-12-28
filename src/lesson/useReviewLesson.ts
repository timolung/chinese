// Start a lesson on words the learner already knows, weakest first.

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { useVocab, vocabById } from "../data/useVocab.ts";
import { isUnseen } from "../review/sm2.ts";
import { NEW_BATCH } from "../review/sizeSetting.ts";
import { createLesson } from "./lessons.ts";
import { wordIdsOf } from "./lessonRows.ts";
import { pickReviewWords } from "./pickReviewWords.ts";
import { useLessonRuns } from "./runStore.ts";
import { lessonTheme } from "./themes.ts";
import { LESSON_PATH } from "./useNewLesson.ts";

export function useReviewLesson(): {
  available: boolean;
  section: string | undefined;
  start: () => void;
} {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const navigate = useNavigate();
  const { runs, open } = useLessonRuns();

  const wordIds = useMemo(() => {
    // Opened earlier and left before the first answer: offer the same words
    // rather than saving another lesson each time.
    const untouched = Object.keys(runs).find(
      (id) =>
        runs[id].run.turn === 0 &&
        progress[id] &&
        !progress[id].last_reviewed &&
        wordIdsOf(id).every((w) => !isUnseen(progress[w])),
    );
    return untouched
      ? wordIdsOf(untouched)
      : pickReviewWords(vocab, progress, NEW_BATCH);
  }, [vocab, progress, runs]);

  return {
    available: wordIds.length > 0,
    section: wordIds.length ? lessonTheme(wordIds, vocabById()).label : undefined,
    start() {
      if (wordIds.length === 0) return;
      open(createLesson(wordIds));
      navigate(LESSON_PATH);
    },
  };
}

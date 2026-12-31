// Does one part of a lesson again, or goes on with it if it was left halfway.

import { useNavigate } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import { replayId, replayRun } from "../lesson/replay.ts";
import { seenBefore, useLessonRuns } from "../lesson/runStore.ts";
import { LESSON_PATH } from "../lesson/useStartLesson.ts";
import { duePairs } from "../mix-ups/store.ts";
import { withMixUps } from "./lessonMixUps.ts";

export function useReplayPart(): (lessonId: string, part: number) => void {
  const navigate = useNavigate();
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const replay = useLessonRuns((s) => s.replay);
  return (lessonId, part) => {
    replay(replayId(lessonId, part), () =>
      withMixUps(replayRun(lessonId, part, seenBefore(lessonId), vocab, progress), duePairs(progress)),
    );
    navigate(LESSON_PATH);
  };
}

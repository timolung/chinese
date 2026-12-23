// Save a lesson as completed and switch to its recap. Used with the closing
// story read or skipped; reading is recorded by the story itself.

import { flushProgressNow } from "../data/useProgress.ts";
import type { Run } from "./engine.ts";
import { resultsOf } from "./lessonResults.ts";
import { completeLesson } from "./lessons.ts";
import { useLessonRuns } from "./runStore.ts";

export function finishLesson(lessonId: string, run: Run): void {
  completeLesson(lessonId, resultsOf(run));
  useLessonRuns.getState().finish(lessonId);
  void flushProgressNow();
}

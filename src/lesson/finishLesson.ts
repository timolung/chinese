// Save a lesson as completed and switch to its recap. Used with the closing
// story read or skipped; reading is recorded by the story itself. A part done again
// only ends: the lesson stays as it was.

import { saveStory } from "../data/extrasStore.ts";
import { flushProgressNow } from "../data/useProgress.ts";
import type { Run } from "./engine.ts";
import { fireOf } from "./fire.ts";
import { resultsOf } from "./lessonResults.ts";
import { completeLesson } from "./lessons.ts";
import { isReplay } from "./replay.ts";
import { useLessonRuns } from "./runStore.ts";
import { recordStreak } from "./streakRecord.ts";

export function finishLesson(lessonId: string, run: Run): void {
  if (!isReplay(lessonId)) {
    completeLesson(lessonId, resultsOf(run));
    const { storyId } = useLessonRuns.getState().runs[lessonId] ?? {};
    if (storyId) saveStory(storyId); // so the next lessons close with others
  }
  recordStreak(fireOf(run.fire).best);
  useLessonRuns.getState().finish(lessonId);
  void flushProgressNow();
}

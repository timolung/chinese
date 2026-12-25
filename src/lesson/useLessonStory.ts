// The lesson waiting for its closing story to be read, and which story.

import { exercisesDone, type Run } from "./engine.ts";
import { useLessonRuns } from "./runStore.ts";

export type LessonStory = { lessonId: string; storyId: string; run: Run };

export function useLessonStory(): LessonStory | null {
  const { activeId, runs } = useLessonRuns();
  const saved = activeId ? runs[activeId] : undefined;
  if (!activeId || !saved?.storyId || !exercisesDone(saved.run)) return null;
  return { lessonId: activeId, storyId: saved.storyId, run: saved.run };
}

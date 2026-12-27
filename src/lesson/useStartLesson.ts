// Start a lesson on any words: save it, unless there already is one for them, and
// go there.

import { useNavigate } from "react-router-dom";
import { createLesson } from "./lessons.ts";
import { useLessonRuns } from "./runStore.ts";

export const LESSON_PATH = "/review/lessons/session";

export function useStartLesson(): (wordIds: string[]) => void {
  const navigate = useNavigate();
  const open = useLessonRuns((s) => s.open);
  return (wordIds) => {
    if (wordIds.length === 0) return;
    open(createLesson(wordIds));
    navigate(LESSON_PATH);
  };
}

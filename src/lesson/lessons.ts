// Read and write saved lessons through the shared progress store.

import { useMemo } from "react";
import { getProgress, updateProgress, useProgress } from "../data/useProgress.ts";
import {
  completedRow,
  lessonIdFor,
  listLessons,
  newLessonRow,
  type Lesson,
} from "./lessonRows.ts";
import type { LessonResults } from "./lessonResults.ts";

// Save a lesson for these words unless there already is one. Returns its id.
export function createLesson(wordIds: string[]): string {
  const id = lessonIdFor(wordIds);
  if (!getProgress(id)) updateProgress(id, (prev) => prev ?? newLessonRow(id));
  return id;
}

export function completeLesson(id: string, results?: LessonResults): void {
  updateProgress(id, (prev) => completedRow(prev, id, new Date(), results));
}

export function useLessons(): Lesson[] {
  const { data } = useProgress();
  return useMemo(() => listLessons(data), [data]);
}

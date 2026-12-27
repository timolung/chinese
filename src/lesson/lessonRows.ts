// Saved lessons: one synced progress row each, "lesson:<word ids>", like
// the day: and story: rows. The words are the identity, so taking the same
// five again (or redoing them) updates one row.
//   due           → date created
//   last_reviewed → date last completed, blank until then
//   results of the last completed run: see lessonResults.ts
// status must stay "new": the growth chart counts any other status, on any
// row, as a word.

import type { Progress, ProgressRow } from "../data/types.ts";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import { packResults, unpackResults, type LessonResults } from "./lessonResults.ts";

export const LESSON_ID_PREFIX = "lesson:";
// The `data` of a lesson marked as complete without doing it (markComplete.ts).
export const MARKED = '{"marked":true}';
// Also while it is being done after all, until it is finished.
export const isMarked = (row: ProgressRow | null): boolean => !!row?.data?.includes('"marked":true');

export type Lesson = {
  id: string;
  wordIds: string[];
  created: string; // ISO
  completed: string | null; // ISO
  results: LessonResults | null;
  marked: boolean; // completed without doing it
};

export function lessonIdFor(wordIds: string[]): string {
  return LESSON_ID_PREFIX + wordIds.join(",");
}

export function wordIdsOf(lessonId: string): string[] {
  return lessonId.slice(LESSON_ID_PREFIX.length).split(",").filter(Boolean);
}

export function newLessonRow(id: string, now = new Date()): ProgressRow {
  return normalizeProgressRow({ id, due: now.toISOString() });
}

export function completedRow(
  prev: ProgressRow | null,
  id: string,
  now = new Date(),
  results?: LessonResults,
): ProgressRow {
  return {
    ...(prev ?? newLessonRow(id, now)),
    last_reviewed: now.toISOString(),
    ...(results ? packResults(results) : {}),
  };
}

export function lessonFromRow(row: ProgressRow): Lesson {
  const wordIds = wordIdsOf(row.id);
  return {
    id: row.id,
    wordIds,
    created: row.due,
    completed: row.last_reviewed || null,
    results: unpackResults(row, wordIds),
    marked: isMarked(row),
  };
}

// Newest first.
export function listLessons(progress: Progress): Lesson[] {
  return Object.values(progress)
    .filter((r) => r.id.startsWith(LESSON_ID_PREFIX))
    .map(lessonFromRow)
    .sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
}

// Jump ahead on the road after passing a test: the lessons before count as done, like ones marked
// as complete, and their words as learned. Those words are never due by themselves, or thousands
// would come up a month later; a miss brings one back. All of it can be taken back.
// Saved words and lessons carry the time of the jump in their `data`.

import { readData } from "../data/rowData.ts";
import type { Progress, ProgressRow } from "../data/types.ts";
import { batchProgress, getAllProgress, updateProgress } from "../data/useProgress.ts";
import { createInitial, DONE_AFTER, GRAD_REPS, isDone, resetToNew } from "../review/sm2.ts";
import { completedRow, isMarked, LESSON_ID_PREFIX, newLessonRow } from "./lessonRows.ts";

const WAIT = DONE_AFTER + 1;
const jumpOf = (row: ProgressRow | null | undefined) => readData<{ jump?: number }>(row)?.jump;
const isLesson = (id: string) => id.startsWith(LESSON_ID_PREFIX);

export const wasJumped = (row: ProgressRow | null | undefined): boolean =>
  !!row && isMarked(row) && jumpOf(row) !== undefined;

export function jumpedWord(prev: ProgressRow | null, id: string, jump: number): ProgressRow {
  return {
    ...(prev ?? createInitial(id)),
    status: "learned",
    interval_days: WAIT,
    reps: GRAD_REPS,
    due: new Date(jump + WAIT * 86_400_000).toISOString(),
    data: JSON.stringify({ jump }),
  };
}

export type Skipped = { id: string; words: string[] };

// The rows a jump over these lessons changes, by id. missed: words to leave as they are.
export function jumpRows(progress: Progress, lessons: Skipped[], missed: Set<string>, now: number): ProgressRow[] {
  return lessons.flatMap(({ id, words }, i) => {
    // A moment apart, so they keep their order on the road. One under way keeps its place.
    const lesson = progress[id]?.data ? progress[id] : newLessonRow(id, new Date(now - lessons.length + i));
    return [
      ...words
        .filter((w) => !missed.has(w) && progress[w]?.status !== "learned")
        .map((w) => jumpedWord(progress[w] ?? null, w, now)),
      { ...completedRow(lesson, id, new Date(now)), data: JSON.stringify({ marked: true, jump: now }) },
    ];
  });
}

// The rows that take back the jump a lesson was part of. Words answered since stay, and so do
// lessons done since. Words that were being learned come up again now.
export function undoRows(progress: Progress, lessonId: string, now = new Date()): ProgressRow[] {
  const jump = jumpOf(progress[lessonId]);
  if (jump === undefined) return [];
  const due = jumpedWord(null, "", jump).due;
  return Object.values(progress)
    .filter((row) => jumpOf(row) === jump && (isLesson(row.id) ? isMarked(row) : isDone(row) && row.due === due))
    .map((row) =>
      isLesson(row.id) ? { ...row, last_reviewed: "", data: "" }
      : row.review_count === 0 ? { ...resetToNew(row, row.id), data: "" }
      : { ...row, status: "learning", interval_days: 1, reps: 1, due: now.toISOString(), data: "" },
    );
}

const save = (rows: ProgressRow[]) =>
  batchProgress(() => rows.forEach((row) => updateProgress(row.id, () => row)));

export const jumpOver = (lessons: Skipped[], missed: string[]): void =>
  save(jumpRows(getAllProgress(), lessons, new Set(missed), Date.now()));

export const undoJump = (lessonId: string): void => save(undoRows(getAllProgress(), lessonId));

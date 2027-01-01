// Jump ahead on the road after passing a test: the lessons before count as done, like ones marked
// as complete, and their words as learned. Those words are never due by themselves, or thousands
// would come up a month later; a miss brings one back. Skipped lessons can be put back.
// Saved words and lessons carry the time of the jump in their `data`.

import { readData } from "../data/rowData.ts";
import type { Progress, ProgressRow } from "../data/types.ts";
import { batchProgress, getAllProgress, updateProgress } from "../data/useProgress.ts";
import type { Past } from "../past-words/wait.ts";
import { createInitial, DONE_AFTER, GRAD_REPS, resetToNew } from "../review/sm2.ts";
import { wordId } from "../data/useVocab.ts";
import { completedRow, isMarked, newLessonRow, wordIdsOf, type Lesson } from "./lessonRows.ts";

const WAIT = DONE_AFTER + 1;
type WordData = { jump?: number; past?: Past }; // past: src/past-words
const jumpOf = (row: ProgressRow | null | undefined) => readData<WordData>(row)?.jump;
const pastIn = (row: ProgressRow | null) => {
  const past = readData<WordData>(row)?.past;
  return past ? { past } : null;
};
const wordsOf = (lessonId: string) => wordIdsOf(lessonId).map(wordId);

// Also by its words: opening a skipped lesson replaces its own `data`.
export function wasJumped(progress: Progress, id: string): boolean {
  const row = progress[id];
  if (!row?.last_reviewed || !isMarked(row)) return false;
  return jumpOf(row) !== undefined || wordsOf(id).some((w) => jumpOf(progress[w]) !== undefined);
}

// Finished, begun, or with a word met: not so for a skipped lesson that was put back.
export const wasTouched = (progress: Progress, { id, completed, wordIds }: Lesson): boolean =>
  !!completed || !!progress[id]?.data || wordIds.some((w) => (progress[wordId(w)]?.status ?? "new") !== "new");

export function jumpedWord(prev: ProgressRow | null, id: string, jump: number): ProgressRow {
  return {
    ...(prev ?? createInitial(id)),
    status: "learned",
    interval_days: WAIT,
    reps: GRAD_REPS,
    due: new Date(jump + WAIT * 86_400_000).toISOString(),
    data: JSON.stringify({ jump, ...pastIn(prev) }),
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

// The rows that put skipped lessons back to be done, in this order after everything done so far.
// Their words are new again, or due now if they were being learned before the jump. Words answered
// since keep their record.
export function resetRows(progress: Progress, lessonIds: string[], now: number): ProgressRow[] {
  return lessonIds.flatMap((id, i) => [
    ...wordsOf(id).flatMap((w): ProgressRow[] => {
      const row = progress[w];
      const jump = jumpOf(row);
      if (jump === undefined) return [];
      const past = pastIn(row);
      const kept = past ? JSON.stringify(past) : "";
      const answered = Math.max(Date.parse(row.last_reviewed) || 0, past?.past.t ?? 0);
      const untouched = row.status === "learned" && answered < jump;
      return [
        !untouched ? { ...row, data: kept }
        : row.review_count === 0 ? { ...resetToNew(row, w), data: "" }
        : { ...row, status: "learning", interval_days: 1, reps: 1, due: new Date(now).toISOString(), data: kept },
      ];
    }),
    { ...progress[id], due: new Date(now + i).toISOString(), last_reviewed: "", data: "" },
  ]);
}

const save = (rows: ProgressRow[]) =>
  batchProgress(() => rows.forEach((row) => updateProgress(row.id, () => row)));

export const jumpOver = (lessons: Skipped[], missed: string[]): void =>
  save(jumpRows(getAllProgress(), lessons, new Set(missed), Date.now()));

export const resetSkipped = (lessonIds: string[]): void =>
  save(resetRows(getAllProgress(), lessonIds, Date.now()));

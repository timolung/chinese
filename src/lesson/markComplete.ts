// Mark a lesson as complete without doing it: its words count as known, so the path goes
// on. Has no results and isn't counted on the profile. Can be taken back until the page is
// reloaded, like the Known button.

import { subscribeAuth } from "../data/auth.ts";
import type { ProgressRow } from "../data/types.ts";
import { getProgress, updateProgress } from "../data/useProgress.ts";
import { wordId } from "../data/useVocab.ts";
import { toggleKnown } from "../review/toggleKnown.ts";
import { completedRow, MARKED, newLessonRow, wordIdsOf } from "./lessonRows.ts";
import { useLessonRuns } from "./runStore.ts";

const undo = new Map<string, { before: ProgressRow; words: string[] }>();
subscribeAuth(() => undo.clear()); // another account's lessons
// Done after all: its words have been answered since.
useLessonRuns.subscribe(({ runs }) => {
  for (const id of undo.keys()) if (runs[id]) undo.delete(id);
});

const isKnown = (id: string) => getProgress(id)?.status === "learned";

export function markComplete(lessonId: string): void {
  const before = getProgress(lessonId) ?? newLessonRow(lessonId);
  const words = wordIdsOf(lessonId).map(wordId).filter((id) => !isKnown(id));
  words.forEach(toggleKnown);
  updateProgress(lessonId, (prev) => ({ ...completedRow(prev, lessonId), data: MARKED }));
  undo.set(lessonId, { before, words });
}

export const canUnmark = (lessonId: string): boolean => undo.has(lessonId);

export function unmark(lessonId: string): void {
  const last = undo.get(lessonId);
  if (!last) return;
  undo.delete(lessonId);
  last.words.filter(isKnown).forEach(toggleKnown);
  updateProgress(lessonId, () => ({ ...last.before, data: last.before.data ?? "" }));
}

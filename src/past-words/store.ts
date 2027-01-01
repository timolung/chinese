// Where a word's wait (wait.ts) is kept: in the `data` of its progress row, as `past`, next to
// whatever else is there.

import { readData } from "../data/rowData.ts";
import type { ProgressRow } from "../data/types.ts";
import { batchProgress, getProgress, updateProgress } from "../data/useProgress.ts";
import { isUnseen } from "../review/sm2.ts";
import { afterAnswer, asWait, share, timesOver, type Past } from "./wait.ts";

type WordData = { jump?: number; past?: Past };
type Row = ProgressRow | null | undefined;

const time = (iso: string | undefined) => (iso && Date.parse(iso)) || 0;

function savedPast(row: Row): Past | null {
  const past = readData<WordData>(row)?.past;
  return past && past.w > 0 && past.t > 0 && typeof past.r === "string" ? past : null;
}

// When its flashcard was last rated, or the word marked as known or jumped over.
const flashcardAt = (row: ProgressRow) => Math.max(time(row.last_reviewed), readData<WordData>(row)?.jump ?? 0);

// A word without one saved starts from its flashcard, and so does one whose flashcard was rated since
// by something that doesn't save it, such as an older version of the app on another device.
export function pastOf(row: ProgressRow): Past {
  const saved = savedPast(row);
  const t = flashcardAt(row);
  const past =
    saved && saved.t >= t
      ? saved
      : { w: asWait(row.status === "learned" ? row.interval_days : 1), r: "", t: t || Math.max(0, time(row.due) - row.interval_days * 86_400_000) };
  const s = Math.max(saved?.s ?? 0, time(row.story_last_seen));
  return s > past.t ? { ...past, s } : past;
}

const flashcardShare = (row: ProgressRow) => (row.review_count > 0 ? row.correct_count / row.review_count : 1);

// How well a word is going lately, from 0 to 1.
export function shareOf(row: ProgressRow): number {
  const { r } = pastOf(row);
  return r ? share(r) : flashcardShare(row);
}

const withPast = (row: ProgressRow, past: Past): ProgressRow => ({
  ...row,
  data: JSON.stringify({ ...readData<WordData>(row), past }),
});

// The row with an answer on its word saved. before: as it was before its flashcard was rated.
// again: asked again after a miss, which changes neither the wait nor the last answers.
export function withAnswer(before: Row, row: ProgressRow, right: boolean, { again = false, now = Date.now() } = {}): ProgressRow {
  const past = before && !isUnseen(before) ? pastOf(before) : { w: 1, r: "", t: now };
  const next = again ? { ...past, t: now } : afterAnswer(past, right, now, before ? flashcardShare(before) : 1);
  delete next.s; // the answer is later
  return withPast(row, next);
}

export type WordAnswer = { id: string; right: boolean };

// Answers that leave the flashcard alone. Words not met yet have nothing to save it with.
export function saveAnswers(answers: WordAnswer[]): void {
  const met = answers.filter(({ id }) => !isUnseen(getProgress(id)));
  if (met.length === 0) return;
  batchProgress(() => {
    for (const { id, right } of met) updateProgress(id, (prev) => withAnswer(prev, prev!, right));
  });
}

// Words read, by when. A lesson's sentences have dozens, so they are saved together (saveReads) and
// only where it makes a difference: for words at least halfway through their wait.
const HALFWAY = 0.5;

export function readRows(read: Map<string, number>, rowOf: (id: string) => Row): ProgressRow[] {
  return [...read].flatMap(([id, at]) => {
    const row = rowOf(id);
    if (!row || isUnseen(row)) return [];
    const past = pastOf(row);
    return at > past.t && timesOver(past, at) >= HALFWAY ? [withPast(row, { ...past, s: at })] : [];
  });
}

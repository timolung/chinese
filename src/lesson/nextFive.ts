// The words of the lessons to come. New words follow one set path; words met
// anywhere else are passed over. Words the learner starred get lessons of their
// own: the stories are written for words next to each other on the path, so each
// one mixed in is a word less in the closing story. Nothing is stored: it is
// worked out again after every change.

import type { Progress, Vocab } from "../data/types.ts";
import { learnOrder } from "../review/queries.ts";
import { NEW_BATCH } from "../review/sizeSetting.ts";
import { isUnseen } from "../review/sm2.ts";

// busy: words of lessons in progress, some of which may not have come up yet.
function notMet(vocab: Vocab[], progress: Progress, busy: Set<string>): string[] {
  return learnOrder(vocab)
    .map((v) => v.id)
    .filter((id) => isUnseen(progress[id]) && !busy.has(id));
}

// The next `count` lessons on the path, fewer near its end.
export function pathLessons(
  vocab: Vocab[],
  progress: Progress,
  busy: Set<string>,
  count: number,
): string[][] {
  const ids = notMet(vocab, progress, busy).slice(0, count * NEW_BATCH);
  const lessons: string[][] = [];
  for (let i = 0; i < ids.length; i += NEW_BATCH) lessons.push(ids.slice(i, i + NEW_BATCH));
  return lessons;
}

// Every starred word not met yet, in the order of the path.
export function yourWords(vocab: Vocab[], progress: Progress, busy: Set<string>): string[] {
  return notMet(vocab, progress, busy).filter((id) => progress[id]?.starred);
}

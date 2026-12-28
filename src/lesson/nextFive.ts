// Starred words have their own path, independent of themed lessons.
import type { Progress, Vocab } from "../data/types.ts";
import { learnOrder } from "../review/queries.ts";
import { themedLessons } from "./themes.ts";
import { isUnseen } from "../review/sm2.ts";

// busy: words of lessons in progress, some of which may not have come up yet.
function notMet(vocab: Vocab[], progress: Progress, busy: Set<string>): Vocab[] {
  return learnOrder(vocab).filter(({ id }) => isUnseen(progress[id]) && !busy.has(id));
}

// The next `count` lessons on the path, fewer near its end.
export function pathLessons(
  vocab: Vocab[],
  progress: Progress,
  busy: Set<string>,
  count: number,
): string[][] {
  return themedLessons(notMet(vocab, progress, busy), count);
}

// Every starred word not met yet, in the order of the path.
export function yourWords(vocab: Vocab[], progress: Progress, busy: Set<string>): string[] {
  return notMet(vocab, progress, busy).map((v) => v.id).filter((id) => progress[id]?.starred);
}

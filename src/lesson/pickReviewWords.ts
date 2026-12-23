// Words for a review lesson: ones already learned or being learned, starting
// from the weakest and kept to its section, the way "Learn 5 new" groups new
// words. Words that have been in the fewest lessons go first, so it works
// through everything before repeating.

import type { Progress, ProgressRow, Vocab } from "../data/types.ts";
import { isUnseen } from "../review/sm2.ts";
import { listLessons } from "./lessonRows.ts";

const misses = (r: ProgressRow) => r.review_count - r.correct_count;

export function pickReviewWords(
  vocab: Vocab[],
  progress: Progress,
  limit: number,
): string[] {
  const timesInLesson = new Map<string, number>();
  for (const lesson of listLessons(progress))
    for (const id of lesson.wordIds)
      timesInLesson.set(id, (timesInLesson.get(id) ?? 0) + 1);
  const times = (v: Vocab) => timesInLesson.get(v.id) ?? 0;

  // Ease drops with every "Again", so the lowest is the weakest.
  const weakestFirst = vocab
    .filter((v) => !isUnseen(progress[v.id]))
    .sort((a, b) => {
      const p = progress[a.id];
      const q = progress[b.id];
      return (
        times(a) - times(b) ||
        p.ease - q.ease ||
        misses(q) - misses(p) ||
        p.last_reviewed.localeCompare(q.last_reviewed)
      );
    });
  if (weakestFirst.length === 0) return [];

  const [anchor] = weakestFirst;
  const related = weakestFirst.filter(
    (v) => v.section === anchor.section && times(v) === times(anchor),
  );
  // A section running out is topped up with the next weakest words.
  return [...new Set([...related, ...weakestFirst])]
    .slice(0, limit)
    .map((v) => v.id);
}

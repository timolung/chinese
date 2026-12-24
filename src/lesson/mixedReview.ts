// Sentences on words from outside the lesson, mixed in once every lesson
// word has had its first flashcard: one after every one to three lesson
// exercises, about a quarter of a lesson without misses.

import { nextWord, type Run } from "./engine.ts";

export const MAX_GAP = 3; // lesson exercises between two reviews: 1 to this
export const MAX_REVIEWS = 8; // so a lesson with many misses doesn't drag on

// Looks random but stays the same for the same run, so re-rendering or
// reloading doesn't change what comes next. The last review's word is picked
// at random, so redoing a lesson gives other gaps.
function gapAfter(run: Run): number {
  const reviews = run.reviews ?? [];
  const seed = [run.words[0]?.id, reviews.length, reviews.at(-1)?.id].join();
  let h = 2166136261; // FNV-1a
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return 1 + (((h ^ (h >>> 15)) >>> 0) % MAX_GAP);
}

export function reviewDue(run: Run): boolean {
  const reviews = run.reviews ?? [];
  const last = reviews.at(-1)?.turn ?? run.words.length;
  return (
    reviews.length < MAX_REVIEWS &&
    run.turn - last >= gapAfter(run) &&
    nextWord(run) !== null
  );
}

export function addReview(run: Run, wordId: string): Run {
  return { ...run, reviews: [...(run.reviews ?? []), { id: wordId, turn: run.turn }] };
}

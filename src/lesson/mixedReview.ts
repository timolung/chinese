// Words from outside the lesson, mixed in so it isn't always one of the same
// five.
// Flashcards: one after every two of the lesson's.
// Sentences: once every lesson word has had its first flashcard, one after
// every one to three lesson exercises, about a quarter of a lesson without
// misses.

import { nextWord, STAGES, type Outcome, type Run } from "./engine.ts";
import { afterCard, afterSentence } from "./fire.ts";

const CARD_GAP = 2;
export const MAX_CARDS = 5;

export function cardDue(run: Run): boolean {
  const cards = run.cards ?? [];
  const next = nextWord(run);
  return (
    cards.length < MAX_CARDS &&
    run.turn - (cards.at(-1)?.turn ?? 0) >= CARD_GAP &&
    run.reviews?.at(-1)?.turn !== run.turn && // never two in a row
    next !== null &&
    STAGES[next.stage] === "flash" &&
    !next.returnTo // back for a look, after a miss
  );
}

// hard, here and below: see engine.ts.
export function addCard(run: Run, wordId: string, outcome: Outcome, hard = false): Run {
  return { ...run, fire: afterCard(run.fire, outcome), cards: [...(run.cards ?? []), { id: wordId, turn: run.turn, ...(hard ? { hard } : {}) }] };
}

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
    run.cards?.at(-1)?.turn !== run.turn &&
    nextWord(run) !== null
  );
}

export function addReview(run: Run, wordId: string, outcome?: Outcome, hard = false): Run {
  return {
    ...run,
    ...(outcome ? { fire: afterSentence(run.fire, outcome) } : {}),
    reviews: [...(run.reviews ?? []), { id: wordId, turn: run.turn, ...(hard ? { hard } : {}) }],
  };
}

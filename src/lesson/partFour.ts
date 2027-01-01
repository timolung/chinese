// Part 4: flashcards of other words, then a round of Timed with a score to reach.
// The words are ones learned or being learned, those furthest past their wait first
// (src/past-words). One asked earlier in the lesson has only just begun to wait.

import type { Progress, Vocab } from "../data/types.ts";
import { HARD_IN_PART_FOUR, inOrder, limitHard } from "../past-words/order.ts";
import { isUnseen } from "../review/sm2.ts";
import type { Outcome, Run } from "./engine.ts";
import { afterCard } from "./fire.ts";
import { openNextPart } from "./opening.ts";
import { REVIEW_PART } from "./parts.ts";

export const CARDS = 10;

// Learned or being learned, and not in the lesson. By text too: a word can be
// listed under more than one id.
export function otherWords(run: Run, vocab: Vocab[], progress: Progress): Vocab[] {
  const ids = new Set(run.words.map((w) => w.id));
  const texts = new Set(vocab.filter((v) => ids.has(v.id)).map((v) => v.simplified));
  return vocab.filter(
    (v) => !ids.has(v.id) && !texts.has(v.simplified) && !isUnseen(progress[v.id]),
  );
}

// The run with its next part opened. Someone who knows no other words yet has no
// part 4.
export function toNextPart(
  run: Run,
  vocab: Vocab[],
  progress: Progress,
  rng: () => number = Math.random,
): Run {
  const next = openNextPart(run);
  if (next.part !== REVIEW_PART) return next;
  const order = inOrder(otherWords(run, vocab, progress), progress, rng);
  const left = limitHard(order, progress, HARD_IN_PART_FOUR).slice(0, CARDS).map((v) => v.id);
  return left.length > 0 ? { ...next, partFour: { left, done: 0 } } : openNextPart(next);
}

export function cardDone(run: Run, card: string, outcome: Outcome): Run {
  const { left, done } = run.partFour!;
  return {
    ...run,
    fire: afterCard(run.fire, outcome),
    partFour: { left: left.filter((id) => id !== card), done: done + 1 },
  };
}

// Half your best, so it can be reached and grows with you.
export const scoreToReach = (best: number): number =>
  Math.min(30, Math.max(10, Math.round(best / 2)));

// What takes the place of a few mixed-in reviews, once per lesson each, so a lesson gets no longer:
//   a word that comes back for a meaning of a higher HSK level (花: flower, later also to spend).
//     Shown where the first flashcard of another word would be, asked in a later part.
//   one grammar question, from part 2.
// What there is to show or ask is up to the caller (src/routes/lessonExtra.ts).

import type { Run } from "./engine.ts";
import { afterQuestion } from "./fire.ts";
import { cardDue, reviewDue } from "./mixedReview.ts";

export type Extra = "back" | "askBack" | "grammar";

export function extraDue(run: Run): Extra | null {
  if (!run.back && !run.cards?.length && cardDue(run)) return "back";
  if (!run.part || !reviewDue(run)) return null;
  if (run.back && !run.back.asked) return "askBack";
  return run.grammar ? null : "grammar";
}

// shown: the id of the sentence it was shown with.
export const showBack = (run: Run, back: { id: string; meaning: string; shown: string }): Run => ({
  ...run,
  back,
  cards: [...(run.cards ?? []), { id: back.id, turn: run.turn }],
});

export const askedBack = (run: Run, right: boolean): Run =>
  asReview({ ...run, back: { ...run.back!, asked: true } }, run.back!.id, right);

// question: the id of its sentence.
export const askedGrammar = (run: Run, question: string, right: boolean): Run =>
  asReview({ ...run, grammar: question }, question, right);

const asReview = (run: Run, id: string, right: boolean): Run => ({
  ...run,
  fire: afterQuestion(run.fire, right),
  reviews: [...(run.reviews ?? []), { id, turn: run.turn }],
});

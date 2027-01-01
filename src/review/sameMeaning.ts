// The other right answers to a flashcard with the English on the front: 一块儿 for 一起. Words with
// the very same main meaning and word type, of those the learner has met. Pure.

import type { Progress, Vocab } from "../data/types.ts";
import type { WordMeaning } from "../word-card/useWordMeanings.ts";
import { isUnseen } from "./sm2.ts";

export function alsoRight(
  card: Vocab,
  vocab: Vocab[],
  progress: Progress,
  meanings: Record<string, WordMeaning[]>,
): Vocab[] {
  const mainOf = (v: Vocab) => (meanings[v.simplified]?.[0]?.en ?? v.english).map((m) => m.toLowerCase()).sort().join("; ");
  const main = mainOf(card);
  return vocab.filter(
    (v) => v.simplified !== card.simplified && v.pos === card.pos && !isUnseen(progress[v.id]) && mainOf(v) === main,
  );
}

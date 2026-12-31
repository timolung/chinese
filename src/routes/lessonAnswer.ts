// What an answer to one of a lesson word's own sentences does to the lesson. Pure.

import { grade, type Available, type Outcome, type Run, type WordRun } from "../lesson/engine.ts";
import { missed, type Redo } from "../lesson/redo.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import type { Item } from "../sentence-practice/types.ts";
import { hasOther, stageItem } from "./lessonItem.ts";

// others: words of other blanks that were filled in wrong.
export type Asked = { sentenceId: string; type: Item["type"]; reply: boolean; others: string[] };

export const availableIn = (ctx: BuildCtx): Available => (id, stage) =>
  stage === "flash" || stageItem(ctx, { id, used: [] }, stage, true) !== null;

export function afterSentenceAnswer(ctx: BuildCtx, run: Run, word: WordRun, outcome: Outcome, asked: Asked): Run {
  const { sentenceId, type, reply } = asked;
  // A sentence that was heard can also be put in order from English.
  const another = hasOther(ctx, word.id, sentenceId, type === "listen" ? "order" : type, outcome === "miss");
  const redo: Redo = { kind: "sentence", id: word.id, sentence: sentenceId, type, reply };
  const next = grade(run, { outcome, sentenceId, another, redo }, availableIn(ctx));
  // Another of the lesson's words, wrong in the same sentence: its flashcard, too.
  return run.words
    .filter((w) => w.id !== word.id && asked.others.includes(ctx.vocabById.get(w.id)?.simplified ?? ""))
    .reduce((r, { id }) => missed(r, { kind: "card", id }), next);
}

// The next thing to ask again in this part (src/lesson/redo.ts), built again
// with its choices in another order. One that can't be built any more is passed over. Pure.

import type { Vocab } from "../data/types.ts";
import { grammarQuestion, type GrammarData, type GrammarQuestion } from "../grammar-question/pick.ts";
import type { Run } from "../lesson/engine.ts";
import { redoNow, type Redo } from "../lesson/redo.ts";
import { pairId, type Pair } from "../mix-ups/pairs.ts";
import { studied, type Data } from "../select-all/rounds.ts";
import { makeItem, onlySentence, type BuildCtx } from "../sentence-practice/buildItems.ts";
import type { Item } from "../sentence-practice/types.ts";
import { makeCheck, type LessonCheck } from "./lessonCheck.ts";
import type { Questions } from "../replies/questionStore.ts";
import { replyItem } from "./lessonReply.ts";
import { meaningQuestion, type MeaningQuestion } from "./lessonMeaning.ts";

type Shown =
  | { check: LessonCheck }
  | { back: MeaningQuestion; word: Vocab }
  | { grammar: GrammarQuestion }
  | { card: Vocab }
  | { sentence: Item }
  | { pair: Pair };
type From = { data: Data; grammar: GrammarData; pairs: Pair[]; questions: Questions | null; canListen: boolean };
export type LessonRedo = { redo: Redo; show: Shown };

export function lessonRedo(ctx: BuildCtx, run: Run, from: From): LessonRedo | null {
  for (const redo of redoNow(run)) {
    const show = build(ctx, run, from, redo);
    if (show) return { redo, show };
  }
  return null;
}

function build(ctx: BuildCtx, run: Run, { data, grammar, pairs, questions, canListen }: From, redo: Redo): Shown | null {
  const { rng, corpus, vocabById } = ctx;
  if (redo.kind === "grammar") {
    const question = grammarQuestion(grammar, corpus.byId, () => true, new Set(), rng, redo.sentence);
    return question && { grammar: question };
  }
  if (redo.kind === "pair") {
    const pair = pairs.find((p) => pairId(p) === redo.pair);
    return pair ? { pair } : null;
  }
  const word = vocabById.get(redo.id);
  if (!word) return null;
  const mine = run.words.flatMap((w) => vocabById.get(w.id) ?? []);
  const pool = [...mine, ...studied(ctx.vocab, ctx.progress)];
  if (redo.kind === "card") return { card: word };
  if (redo.kind === "back") {
    const back = meaningQuestion(ctx, pool, data, word, rng, { meaning: redo.meaning, only: redo.sentence });
    return back && { back, word };
  }
  if (redo.kind === "check") {
    const about = redo.meaning && redo.sentence ? { meaning: redo.meaning, only: redo.sentence } : undefined;
    const check = makeCheck({ id: redo.id, kind: redo.check }, word, pool, data, rng, ctx, about);
    return check && { check };
  }
  const reply = redo.reply && questions && replyItem(ctx, redo.id, redo.sentence, questions);
  if (reply) return { sentence: reply };
  const type = redo.type === "listen" && !canListen ? "order" : redo.type;
  const s = corpus.byId.get(redo.sentence);
  const one = s && onlySentence(ctx, word.simplified, s);
  const sentence = one && makeItem(one, redo.id, [type], 1, undefined, Infinity, mine);
  return sentence ? { sentence } : null;
}

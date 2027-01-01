// What a lesson shows or asks in place of a mixed-in review (src/lesson/extras.ts): a word
// that comes back for another meaning, or the grammar question. Pure.

import type { Vocab } from "../data/types.ts";
import { grammarQuestion, type GrammarData, type GrammarQuestion } from "../grammar-question/pick.ts";
import { introFor, type GrammarIntro } from "../grammar-question/intro.ts";
import type { Run } from "../lesson/engine.ts";
import { extraDue } from "../lesson/extras.ts";
import { askedGrammarIds, explainedPoints } from "../data/extrasStore.ts";
import { studied, type Data } from "../select-all/rounds.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { unknownCount } from "../sentences/rank.ts";
import type { Sentence } from "../sentences/types.ts";
import { wordBack, type Back } from "./lessonBack.ts";
import { meaningQuestion, type MeaningQuestion } from "./lessonMeaning.ts";

export type LessonExtra =
  | { kind: "back"; back: Back }
  | { kind: "askBack"; word: Vocab; question: MeaningQuestion }
  | { kind: "grammar"; question: GrammarQuestion; intro: GrammarIntro | null };

export function lessonExtra(ctx: BuildCtx, run: Run, data: Data, grammar: GrammarData): LessonExtra | null {
  const { progress, rng } = ctx;
  const due = extraDue(run);
  if (due === "back") {
    const back = wordBack(ctx, run);
    return back && { kind: "back", back };
  }
  if (due === "askBack") {
    const { id, meaning, shown, used = [] } = run.back!;
    const word = ctx.vocabById.get(id);
    const question = word && meaningQuestion(ctx, studied(ctx.vocab, progress), data, word, rng, { meaning, not: [shown, ...used] });
    if (question) return { kind: "askBack", word, question };
  }
  if (due === "askBack" || due === "grammar") {
    if (run.grammar) return null;
    const known = (s: Sentence) => unknownCount(s, null, progress, ctx.vocabByHeadword) === 0;
    const question = grammarQuestion(grammar, ctx.corpus.byId, known, askedGrammarIds(progress), rng);
    if (!question) return null;
    return { kind: "grammar", question, intro: introFor(question, grammar, ctx.corpus.byId, known, explainedPoints(progress)) };
  }
  return null;
}

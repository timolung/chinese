// "Build the reply" in a lesson: for two of its words it takes the place of putting a sentence in
// order. Only where one of the word's sentences has a question the learner can read; a redo of
// the lesson starts from another word.

import { inFirstLessons } from "../data/firstLessons.ts";
import type { Vocab } from "../data/types.ts";
import type { Run, Stage, WordRun } from "../lesson/engine.ts";
import type { Questions } from "../replies/questionStore.ts";
import { knownBy, makeTurn, type Known } from "../replies/replies.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import type { Item } from "../sentence-practice/types.ts";
import { isChineseFirst, sameMeaning, stageItem } from "./lessonItem.ts";
import { heardItem, withoutHeard } from "./lessonListen.ts";

export const REPLIES_PER_LESSON = 2;
const MAX_UNKNOWN = 2; // unfamiliar words, in the question and in the reply; none in the first lessons

const textOf = (ctx: BuildCtx, id: string) => ctx.vocabById.get(id)?.simplified ?? "";

// The word's sentences that can be a reply.
function repliesTo(ctx: BuildCtx, id: string, questions: Questions, known: Known) {
  const v = ctx.vocabById.get(id);
  const most = v && inFirstLessons(v) ? 0 : MAX_UNKNOWN;
  const readable = (tok: string[]) => new Set(tok.filter((w) => !known(w))).size <= most;
  return (ctx.corpus.byWord.get(textOf(ctx, id)) ?? []).filter((s) => {
    const question = questions.get(s.id);
    return question && readable(question.q.tok) && readable(s.tok);
  });
}

// Which sentences are kept for a reply, by word id. The same for the whole lesson.
export function replyPlan(ctx: BuildCtx, run: Run, questions: Questions): Map<string, string[]> {
  const lesson = new Set(run.words.map((w) => textOf(ctx, w.id)));
  const met = knownBy(ctx.vocab, ctx.progress);
  const known = (w: string) => lesson.has(w) || met(w);
  const start = (run.words[0]?.seen?.length ?? 0) % Math.max(1, run.words.length);
  const plan = new Map<string, string[]>();
  const taken = new Set<string>();
  for (const { id } of [...run.words.slice(start), ...run.words.slice(0, start)]) {
    if (plan.size === REPLIES_PER_LESSON) break;
    const ids = repliesTo(ctx, id, questions, known).map((s) => s.id).filter((s) => !taken.has(s));
    if (ids.length) plan.set(id, ids);
    for (const s of ids) taken.add(s);
  }
  return plan;
}

// The exercise for a stage: a reply where one is planned, and the other words' sentences to build
// are heard, unless the learner can't listen now.
export function lessonStageItem(
  ctx: BuildCtx,
  run: Run,
  word: WordRun,
  stage: Exclude<Stage, "flash">,
  questions: Questions | null,
  peers: Vocab[],
  canListen = true,
): Item | null {
  const usual = (w: WordRun) => stageItem(ctx, w, stage, isChineseFirst(run), peers);
  const orHeard = () => {
    if (!canListen || stage === "translate") return usual(word);
    return stage === "fill" ? withoutHeard(ctx, run, word, usual) : heardItem(ctx, run, word, peers, usual(word));
  };
  const kept = (questions && replyPlan(ctx, run, questions).get(word.id)) ?? [];
  if (!questions || !kept.length) return orHeard();
  // Until then, other sentences where there are any.
  if (stage === "fill") return usual({ ...word, used: [...kept.filter((id) => !word.used.includes(id)), ...word.used] });
  if (stage !== "order") return usual(word);

  const text = textOf(ctx, word.id);
  const same = word.missed && sameMeaning(ctx, text, word.missed)?.corpus.byWord.get(text);
  const fresh = kept.filter((id) => !word.used.includes(id) && (!same || same.some((s) => s.id === id)));
  const seen = word.seen ?? [];
  const id = fresh.find((s) => !seen.includes(s)) ?? fresh[0];
  return (id && replyItem(ctx, word.id, id, questions)) || orHeard();
}

export function replyItem(ctx: BuildCtx, wordId: string, sentence: string, questions: Questions): Item | null {
  const a = ctx.corpus.byId.get(sentence);
  const asked = questions.get(sentence);
  if (!a || !asked) return null;
  const { q, decoys } = asked;
  const known = knownBy(ctx.vocab, ctx.progress);
  const { item } = makeTurn({ q, a, decoys }, known, ctx.rng);
  return { ...item, wordId, word: textOf(ctx, wordId), question: q };
}

// A flashcard or exercise on a word from outside the lesson that the learner is
// learning or knows: the one furthest past its wait (src/past-words). For flashcards and every second
// exercise, one that looks like a lesson word comes first, if its wait is over. The lesson's words are never tested or in the sentence, but they are among the
// wrong choices, so seeing one doesn't give the answer away. Part 1 stops at
// fill-in, for these too.

import type { Vocab } from "../data/types.ts";
import { partNumber, type Run } from "../lesson/engine.ts";
import { HARD_CARDS, HARD_SENTENCES, inOrder, isWaitOver, limitHard } from "../past-words/order.ts";
import { isUnseen } from "../review/sm2.ts";
import { makeItem, type BuildCtx } from "../sentence-practice/buildItems.ts";
import { looksLike } from "../sentence-practice/distractors.ts";
import { shuffle } from "../sentence-practice/rng.ts";
import type { ExerciseType, Item } from "../sentence-practice/types.ts";

// The lesson word it is easily mixed up with, if any.
export const lookalikeIn = (peers: Vocab[], v: Vocab) =>
  peers.find((p) => looksLike(p.simplified, v.simplified));

function candidates(ctx: BuildCtx, run: Run, peers: Vocab[], similarFirst: boolean): Vocab[] {
  const { progress, rng } = ctx;
  const had = [...run.words, ...(run.reviews ?? []), ...(run.cards ?? [])];
  const skip = new Set(had.map((w) => w.id));
  // By text too: a word can be listed under more than one id.
  const inLesson = new Set(peers.map((v) => v.simplified));
  const known = ctx.vocab.filter(
    (v) => !skip.has(v.id) && !inLesson.has(v.simplified) && !isUnseen(progress[v.id]),
  );
  const order = inOrder(known, progress, rng);
  if (!similarFirst) return order;
  const similar = order.filter((v) => lookalikeIn(peers, v) && isWaitOver(progress[v.id]));
  return [...similar, ...order.filter((v) => !similar.includes(v))];
}

const hardIn = (had: Run["cards"] = []) => had.filter((w) => w.hard).length;

export function lessonCard(ctx: BuildCtx, run: Run, peers: Vocab[]): Vocab | null {
  const order = candidates(ctx, run, peers, true);
  return limitHard(order, ctx.progress, HARD_CARDS - hardIn(run.cards))[0] ?? null;
}

export function lessonReviewItem(ctx: BuildCtx, run: Run, peers: Vocab[]): Item | null {
  const { progress, rng } = ctx;
  const inLesson = new Set(peers.map((v) => v.simplified));
  const withLessonWord = new Set(
    [...inLesson].flatMap((w) => (ctx.corpus.byWord.get(w) ?? []).map((s) => s.id)),
  );
  const order = limitHard(
    candidates(ctx, run, peers, (run.reviews?.length ?? 0) % 2 === 1),
    progress,
    HARD_SENTENCES - hardIn(run.reviews),
  );
  const firstPart = partNumber(run) === 1;
  // Some words have no sentence that is easy enough.
  for (const v of order) {
    const types: ExerciseType[] = firstPart
      ? ["fill"]
      : progress[v.id].status === "learned"
        ? ["fill", "order", "read", "translate"]
        : ["fill", "order", "read"];
    const item = makeItem(ctx, v.id, shuffle(types, rng), 1, withLessonWord, undefined, peers);
    if (item) return item;
  }
  return null;
}

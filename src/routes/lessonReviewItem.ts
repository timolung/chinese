// An exercise on a word from outside the lesson that the learner is learning
// or knows, picked at random but weighted toward the ones that need it. The
// lesson's words are never tested or in the sentence, but they are among the
// wrong choices, so seeing one doesn't give the answer away. Part 1 stops at
// fill-in, for these too.

import type { Vocab } from "../data/types.ts";
import { partNumber, type Run } from "../lesson/engine.ts";
import { needWeight, weightedShuffle } from "../review/need.ts";
import { isUnseen } from "../review/sm2.ts";
import { makeItem, type BuildCtx } from "../sentence-practice/buildItems.ts";
import { shuffle } from "../sentence-practice/rng.ts";
import type { ExerciseType, Item } from "../sentence-practice/types.ts";

const TRIES = 20; // some words have no sentence that is easy enough

export function lessonReviewItem(ctx: BuildCtx, run: Run, peers: Vocab[]): Item | null {
  const { progress, rng } = ctx;
  const skip = new Set([...run.words, ...(run.reviews ?? [])].map((w) => w.id));
  // By text too: a word can be listed under more than one id.
  const inLesson = new Set(peers.map((v) => v.simplified));
  const withLessonWord = new Set(
    [...inLesson].flatMap((w) => (ctx.corpus.byWord.get(w) ?? []).map((s) => s.id)),
  );
  const known = ctx.vocab.filter(
    (v) => !skip.has(v.id) && !inLesson.has(v.simplified) && !isUnseen(progress[v.id]),
  );
  const order = weightedShuffle(known, (v) => needWeight(progress[v.id]), rng);
  const firstPart = partNumber(run) === 1;
  for (const v of order.slice(0, TRIES)) {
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

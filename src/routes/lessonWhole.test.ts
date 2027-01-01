// Whole lessons on the real words and sentences: does every word get learned, whatever goes wrong?
import { describe, expect, it } from "vitest";
import type { Progress } from "../data/types.ts";
import { themedLessons } from "../lesson/themes.ts";
import { learnOrder } from "../review/queries.ts";
import { markLearned } from "../review/sm2.ts";
import { seeded } from "../sentence-practice/rng.ts";
import { sameMeaning } from "./lessonItem.ts";
import { contextOf, playLesson, vocab, type Answer, type Step } from "./lessonPlayer.fixture.ts";

const LESSONS = [0, 30, 200, 500];
const lessons = themedLessons(learnOrder(vocab), Math.max(...LESSONS) + 1);
const knownBefore = (n: number): Progress => Object.fromEntries(lessons.slice(0, n).flat().map((id) => [id, markLearned(null, id)]));

const learners: Record<string, (rng: () => number) => Answer> = {
  "gets everything right": () => () => "correct",
  "misses a quarter": (rng) => () => (rng() < 0.25 ? "miss" : rng() < 0.1 ? "partial" : "correct"),
  "misses half": (rng) => () => (rng() < 0.5 ? "miss" : "correct"),
  // Each card and each sentence, until it has been seen once.
  "misses everything the first time": () => (step, before) =>
    before.some((s) => s.part === step.part && s.id === step.id && s.kind === step.kind && s.sentence === step.sentence) ? "correct" : "miss",
};
// "Hard" on a card is known.
const isRight = (s: Step) => s.outcome === "correct" || (s.kind === "card" && s.outcome === "partial");
const stage = (s: Step) => (s.kind === "listen" ? "order" : s.kind === "read" ? "translate" : s.kind);

describe.each(Object.keys(learners))("a learner who %s", (name) => {
  const played = LESSONS.map((n) => {
    const rng = seeded(n + 1);
    const before = knownBefore(n);
    return { ids: lessons[n], before, ...playLesson(lessons[n], before, rng, learners[name](rng)) };
  });

  it("sees every word on a card in parts 1 and 3, and gets it right in each exercise", () => {
    for (const { ids, steps } of played)
      for (const id of ids) {
        const its = steps.filter((s) => s.own && s.id === id);
        for (const part of [0, 2]) expect(its.some((s) => s.part === part && s.kind === "card" && isRight(s))).toBe(true);
        for (const exercise of ["fill", "order", "translate"])
          expect(its.some((s) => stage(s) === exercise && isRight(s)), `${id} ${exercise}`).toBe(true);
      }
  });

  it("leaves nothing missed behind: it is right later in the same part", () => {
    for (const { steps } of played)
      steps.forEach((s, i) => {
        if (isRight(s)) return;
        expect(steps.slice(i + 1).some((t) => t.part === s.part && t.id === s.id && t.sentence === s.sentence && isRight(t)), JSON.stringify(s)).toBe(true);
      });
  });

  it("gets at most one new sentence per word and exercise after a miss, of the same meaning", () => {
    for (const { ids, before, steps } of played) {
      const ctx = contextOf(before, seeded(1));
      for (const id of ids)
        for (const exercise of ["fill", "order", "translate"]) {
          const its = steps.filter((s) => s.own && !s.redo && s.id === id && stage(s) === exercise);
          const firstMiss = its.findIndex((s) => s.outcome === "miss");
          if (firstMiss < 0) continue;
          const after = its.slice(firstMiss + 1);
          expect(after.length).toBeLessThanOrEqual(exercise === "translate" ? 0 : 1);
          const text = ctx.vocabById.get(id)!.simplified;
          const same = sameMeaning(ctx, text, its[firstMiss].sentence!)?.corpus.byWord.get(text);
          if (after[0] && same) expect(same.map((s) => s.id)).toContain(after[0].sentence);
        }
    }
  });

  it("sees the flashcard right after a missed fill-in", () => {
    for (const { steps } of played)
      steps.forEach((s, i) => {
        if (!s.own || s.redo || s.kind !== "fill" || s.outcome !== "miss" || !steps.slice(0, i).every((t) => t.kind !== "fill" || t.id !== s.id || t.outcome !== "miss")) return;
        const next = steps.slice(i + 1).find((t) => t.own && !t.redo && t.id === s.id);
        expect(next?.kind).toBe("card");
      });
  });
});

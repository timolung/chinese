import { expect, it } from "vitest";
import { atStop, nextWord, startNextPart, startRun, type Run } from "./engine.ts";
import { missed, redone, redoNow, type Redo } from "./redo.ts";
import { reviewTomorrow } from "./schedule.ts";

const grammar: Redo = { kind: "grammar", sentence: "s1" };
const card: Redo = { kind: "card", id: "x" };
const at = (stage: number): Run => {
  const start = startRun(["a"]);
  return { ...start, words: [{ ...start.words[0], stage }] };
};

it("asks what was missed until it is right, a wrong one after the others", () => {
  const other: Redo = { ...grammar, sentence: "s2" };
  let run = missed(missed(at(2), grammar), other);
  expect(nextWord(run)).toBeNull();
  run = redone(run, grammar, "wrong");
  expect(run.redo).toEqual([other, grammar]);
  run = redone(run, other, "right");
  run = redone(run, grammar, "wrong");
  expect(run.redo).toEqual([grammar]);
  expect(atStop(run)).toBe(false);
  run = redone(run, grammar, "right");
  expect(run).toMatchObject({ redo: [], redone: 4 });
  expect(atStop(run)).toBe(true);
});

it("asks missed cards after the flashcards, and the rest after the exercises", () => {
  const both = (run: Run) => redoNow(missed(missed(run, grammar), card));
  expect(both(at(0))).toEqual([]);
  expect(both({ ...at(2), part: 1, opening: ["a"] })).toEqual([]);
  expect(both(at(1))).toEqual([card]);
  expect(both(at(2))).toEqual([card, grammar]);
});

it("lets a translation be skipped, without putting out the fire", () => {
  const redo: Redo = { kind: "sentence", id: "a", sentence: "s1", type: "translate" };
  const run = redone(missed({ ...at(4), fire: { row: 6, best: 6 } }, redo), redo, "skipped");
  expect(run).toMatchObject({ redo: [], fire: { row: 6 } });
});

it("counts a lesson word's sentence missed again, for tomorrow", () => {
  const redo = { kind: "sentence", id: "a", sentence: "s1" } as const;
  const start = at(2);
  const run = missed({ ...start, words: [{ ...start.words[0], misses: 1 }] }, { ...redo, type: "fill" });
  expect(reviewTomorrow(redone(run, run.redo![0], "wrong").words[0], "miss")).toBe(true);
  const read = missed(run, { ...redo, type: "read" });
  expect(reviewTomorrow(redone(read, read.redo![1], "wrong").words[0], "miss")).toBe(false);
});

it("leaves the rest behind with its part", () => {
  expect(startNextPart(missed(startRun(["a"]), card)).redo).toBeUndefined();
});

import { expect, it } from "vitest";
import { atStop, nextWord, startNextPart, startRun } from "./engine.ts";
import { missed, redone, type Redo } from "./redo.ts";

const grammar: Redo = { kind: "grammar", sentence: "s1" };
const card: Redo = { kind: "card", id: "x" };

it("asks what was missed once more before the part ends, right or not", () => {
  const start = startRun(["a"]);
  let run = missed(missed({ ...start, words: [{ ...start.words[0], stage: 2 }] }, grammar), card);
  expect(nextWord(run)).toBeNull();
  expect(atStop(run)).toBe(false);
  run = redone(run, run.redo![0], false);
  expect(run.redo).toEqual([card]);
  run = redone(run, run.redo![0], true);
  expect(run.redo).toEqual([]);
  expect(run.redone).toBe(2);
  expect(atStop(run)).toBe(true);
});

it("leaves the rest behind with its part", () => {
  expect(startNextPart(missed(startRun(["a"]), card)).redo).toBeUndefined();
});

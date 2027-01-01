import { expect, it } from "vitest";
import { addCheck } from "./checks.ts";
import { grade, skipStage, skipTranslate, startRun, STAGES, type Run } from "./engine.ts";
import { afterSentence, fireOf, stageOf, type Fire } from "./fire.ts";
import { addCard, addReview } from "./mixedReview.ts";
import { gradeOpening, openNextPart } from "./opening.ts";
import { cardDone } from "./partFour.ts";
import { OUTCOME } from "./schedule.ts";

const all = () => true;

it("has its stages at 5, 10, 15 and 20", () => {
  let fire: Fire | undefined;
  for (let n = 1; n <= 30; n++) {
    fire = afterSentence(fire, "correct");
    expect(fire).toEqual({ row: n, best: n });
    expect(stageOf(n)).toBe([5, 10, 15, 20].filter((at) => n >= at).length);
  }
});

it("goes out with a miss", () => {
  expect(afterSentence({ row: 17, best: 17 }, "miss")).toEqual({ row: 0, best: 17 });
});

it("loses five for Close, never below none", () => {
  expect(afterSentence({ row: 16, best: 20 }, "partial")).toEqual({ row: 11, best: 20 });
  expect(afterSentence({ row: 4, best: 4 }, "partial")).toEqual({ row: 0, best: 4 });
});

it("goes on from a lesson saved with levels", () => {
  expect(fireOf({ level: 0, toward: 3 })).toEqual({ row: 3, best: 3 });
  expect(fireOf({ level: 1, toward: 0 }).row).toBe(5);
  expect(fireOf({ level: 5, toward: 0 }).row).toBe(17);
  expect(afterSentence({ level: 2, toward: 1 }, "correct")).toEqual({ row: 10, best: 10 });
});

it("counts every kind of sentence alike, in the lesson and mixed in", () => {
  const run: Run = { ...startRun(["a"]), part: 2, fire: { row: 12, best: 12 } };
  const row = (r: Run) => fireOf(r.fire).row;
  const after = { miss: 0, partial: 7, correct: 13 };
  for (const outcome of ["miss", "partial", "correct"] as const) {
    for (const stage of ["fill", "order", "translate"] as const) {
      const at = { ...run, words: [{ ...run.words[0], stage: STAGES.indexOf(stage) }] };
      expect(row(grade(at, { outcome, sentenceId: "s" }, all))).toBe(after[outcome]);
    }
    expect(row(addReview(run, "b", outcome))).toBe(after[outcome]);
  }
});

it("counts every kind of card: Good and Easy add one, Hard holds, Again puts it out", () => {
  const word = { ...startRun(["a"]).words[0], shown: 1 };
  const run: Run = { ...startRun(["a"]), words: [word], fire: { row: 12, best: 12 }, partFour: { left: ["b"], done: 0 } };
  const opened = { ...openNextPart({ ...run, part: 1 }), fire: run.fire };
  const row = (r: Run) => fireOf(r.fire).row;
  for (const [rating, after] of [["again", 0], ["hard", 12], ["good", 13], ["easy", 13]] as const) {
    const outcome = OUTCOME[rating];
    expect(row(grade(run, { outcome }, all))).toBe(after);
    expect(row(gradeOpening(opened, rating))).toBe(after);
    expect(row(addCard(run, "b", outcome))).toBe(after);
    expect(row(cardDone(run, "b", outcome))).toBe(after);
  }
});

it("is not put out by a new word's first card, skipped translations or unavailable items", () => {
  const fire = { row: 8, best: 8 };
  const run: Run = { ...startRun(["a"]), fire };
  expect(grade(run, { outcome: "miss" }, all).fire).toEqual(fire);
  expect(fireOf(grade(run, { outcome: "correct" }, all).fire).row).toBe(9);
  const last = { ...run, part: 2, words: [{ ...run.words[0], stage: 3 }] };
  expect(skipTranslate(last).fire).toEqual(fire);
  expect(skipStage(last, all).fire).toEqual(fire);
  expect(addReview(run, "b").fire).toEqual(fire);
});

it("counts the quick checks too", () => {
  const run: Run = { ...startRun(["a"]), fire: { row: 12, best: 12 } };
  const check = { id: "a", kind: "tone" as const };
  expect(addCheck(run, check, true).fire).toEqual({ row: 13, best: 13 });
  expect(addCheck(run, check, false).fire).toEqual({ row: 0, best: 12 });
});

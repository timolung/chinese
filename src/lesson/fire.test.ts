import { expect, it } from "vitest";
import { grade, skipStage, skipTranslate, startRun, STAGES, type Run } from "./engine.ts";
import { afterSentence, fireOf, isNextStage, stageOf, type Fire } from "./fire.ts";
import { addCard, addReview } from "./mixedReview.ts";
import { gradeOpening, openPart } from "./opening.ts";

const all = () => true;

it("has its stages at 5, 10, 15 and 20, and shows the next one just before, but never the first", () => {
  let fire: Fire | undefined;
  for (let n = 1; n <= 30; n++) {
    fire = afterSentence(fire, "correct");
    expect(fire).toEqual({ row: n, best: n });
    expect(stageOf(n)).toBe([5, 10, 15, 20].filter((at) => n >= at).length);
    expect(isNextStage(n)).toBe([9, 14, 19].includes(n));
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
  const run: Run = { ...startRun(["a"]), part: 1, fire: { row: 12, best: 12 } };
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

it("ignores every kind of card, skipped translations and unavailable items", () => {
  const fire = { row: 8, best: 8 };
  const run: Run = { ...startRun(["a"]), fire };
  expect(grade(run, { outcome: "miss" }, all).fire).toEqual(fire);
  expect(addCard(run, "b").fire).toEqual(fire);
  run.part = 1;
  run.words[0].stage = 3;
  expect(gradeOpening(openPart(run), "again", all).fire).toEqual(fire);
  expect(skipTranslate(run).fire).toEqual(fire);
  expect(skipStage(run, all).fire).toEqual(fire);
  expect(addReview(run, "b").fire).toEqual(fire);
});

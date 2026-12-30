import { expect, it } from "vitest";
import { grade, skipStage, skipTranslate, startRun, STAGES, type Run } from "./engine.ts";
import { afterSentence, fireOf, isNextStage, stageOf, type Fire } from "./fire.ts";
import { addCard, addReview } from "./mixedReview.ts";
import { gradeOpening, openPart } from "./opening.ts";

const all = () => true;

it("has its stages at 5, 10, 15 and 20, and shows the next one just before, but never the first", () => {
  let fire: Fire | undefined;
  for (let n = 1; n <= 30; n++) {
    fire = afterSentence(fire, "correct", true);
    expect(fire).toEqual({ row: n, best: n });
    expect(stageOf(n)).toBe([5, 10, 15, 20].filter((at) => n >= at).length);
    expect(isNextStage(n)).toBe([9, 14, 19].includes(n));
  }
});

it("goes out when the app finds an answer wrong", () => {
  expect(afterSentence({ row: 17, best: 17 }, "miss", true)).toEqual({ row: 0, best: 17 });
});

it("loses three for Close and five for your own Missed, never below none", () => {
  const fire = { row: 16, best: 20 };
  expect(afterSentence(fire, "partial", true)).toEqual({ row: 13, best: 20 });
  expect(afterSentence(fire, "miss", false)).toEqual({ row: 11, best: 20 });
  expect(afterSentence({ row: 2, best: 2 }, "partial", false)).toEqual({ row: 0, best: 2 });
  expect(afterSentence({ row: 4, best: 4 }, "miss", false)).toEqual({ row: 0, best: 4 });
});

it("goes on from a lesson saved with levels", () => {
  expect(fireOf({ level: 0, toward: 3 })).toEqual({ row: 3, best: 3 });
  expect(fireOf({ level: 1, toward: 0 }).row).toBe(5);
  expect(fireOf({ level: 5, toward: 0 }).row).toBe(17);
  expect(afterSentence({ level: 2, toward: 1 }, "correct", true)).toEqual({ row: 10, best: 10 });
});

it("only goes out for a fill-in, in the lesson and mixed in", () => {
  const run: Run = { ...startRun(["a"]), part: 1, fire: { row: 12, best: 12 } };
  const at = (stage: (typeof STAGES)[number]): Run => ({ ...run, words: [{ ...run.words[0], stage: STAGES.indexOf(stage) }] });
  const row = (r: Run) => fireOf(r.fire).row;
  expect(row(grade(at("fill"), { outcome: "miss" }, all))).toBe(0);
  expect(row(grade(at("order"), { outcome: "miss" }, all))).toBe(7);
  expect(row(grade(at("translate"), { outcome: "miss" }, all))).toBe(7);
  expect(row(grade(at("translate"), { outcome: "correct", sentenceId: "s" }, all))).toBe(13);
  expect(row(addReview(run, "b", "miss", true))).toBe(0);
  expect(row(addReview(run, "b", "miss"))).toBe(7);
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

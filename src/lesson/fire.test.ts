import { expect, it } from "vitest";
import { grade, skipStage, skipTranslate, startRun, type Run } from "./engine.ts";
import { afterSentence, isBlazing, type Fire } from "./fire.ts";
import { addCard, addReview } from "./mixedReview.ts";
import { gradeOpening, openPart } from "./opening.ts";

const all = () => true;

it("lights on the fourth, grows every three and stops at five", () => {
  let fire: Fire | undefined;
  for (let n = 1; n <= 24; n++) {
    fire = afterSentence(fire, "correct");
    const milestones = [4, 7, 10, 13, 16];
    const level = milestones.filter((at) => n >= at).length;
    expect(fire).toEqual({ level, toward: level === 5 ? 0 : n - (milestones[level - 1] ?? 0), row: n });
    expect(isBlazing(fire)).toBe(n >= 15);
  }
});

it("loses one for Close, two for a miss, and starts the next three from scratch", () => {
  const fire = { level: 4, toward: 2 };
  expect(afterSentence(fire, "partial")).toEqual({ level: 3, toward: 0, row: 0 });
  let smaller = afterSentence(fire, "miss");
  expect(smaller).toEqual({ level: 2, toward: 0, row: 0 });
  for (let i = 0; i < 3; i++) smaller = afterSentence(smaller, "correct");
  expect(smaller).toEqual({ level: 3, toward: 0, row: 3 });
});

it("takes four to relight, even after a miss while out", () => {
  let fire = afterSentence({ level: 1, toward: 2 }, "miss");
  expect(fire).toEqual({ level: 0, toward: 0, row: 0 });
  fire = afterSentence(afterSentence(fire, "correct"), "partial");
  for (let i = 0; i < 3; i++) fire = afterSentence(fire, "correct");
  expect(fire).toEqual({ level: 0, toward: 3, row: 3 });
  expect(afterSentence(fire, "correct")).toEqual({ level: 1, toward: 0, row: 4 });
});

it("stops blazing at Close, however big the flame still is", () => {
  const fire = { level: 5, toward: 0, row: 20 };
  expect(isBlazing(fire)).toBe(true);
  expect(isBlazing(afterSentence(fire, "partial"))).toBe(false);
});

it("goes on from a lesson saved before runs were counted", () => {
  const fire = afterSentence({ level: 4, toward: 1 }, "correct");
  expect(fire).toEqual({ level: 4, toward: 2, row: 2 });
  expect(isBlazing({ level: 5, toward: 0 })).toBe(false);
});

it("counts mixed sentences and self-graded translations", () => {
  const run = startRun(["a"]);
  run.part = 1;
  run.words[0].stage = 3;
  run.fire = { level: 0, toward: 2, row: 2 };
  const review = addReview(run, "b", "correct");
  const gotIt = grade(review, { outcome: "correct", sentenceId: "s" }, all);
  expect(gotIt.fire).toEqual({ level: 1, toward: 0, row: 4 });
  expect(addReview(gotIt, "c", "miss").fire?.level).toBe(0);
  const lit = { ...run, fire: { level: 4, toward: 1 } };
  expect(grade(lit, { outcome: "partial" }, all).fire?.level).toBe(3);
  expect(grade(lit, { outcome: "miss" }, all).fire?.level).toBe(2);
});

it("ignores every kind of card, skipped translations and unavailable items", () => {
  const fire = { level: 2, toward: 1 };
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

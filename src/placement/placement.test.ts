import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { Vocab } from "../data/types.ts";
import { choicesFor, meaningOf } from "./choices.ts";
import { jumpPassed, jumpQuestions, livesAfter } from "./jumpTest.ts";
import { levelStep, PER_LEVEL } from "./levelTest.ts";
import { spread } from "./spread.ts";

const vocab = JSON.parse(readFileSync("data/vocab.json", "utf8")) as Vocab[];

// Someone who knows every word up to a level and none above. Gives the level and how many questions.
function take(knows: number, lowest = 1) {
  const answers: boolean[] = [];
  const asked = new Set<string>();
  for (;;) {
    const step = levelStep(answers, lowest);
    if ("start" in step) return { start: step.start, questions: answers.length };
    expect(step.nth).toBeLessThan(PER_LEVEL);
    const question = `${step.level}:${step.nth}`;
    expect(asked).not.toContain(question);
    asked.add(question);
    answers.push(step.level <= knows);
  }
}

it("the level test finds the first level someone doesn't know", () => {
  expect([0, 1, 2, 3, 4, 5, 6, 7].map((knows) => take(knows).start)).toEqual([1, 2, 3, 4, 5, 6, 7, 7]);
  expect(take(0).questions).toBe(9);
  expect(take(4).questions).toBe(15);
});

it("the level test never goes below where the learner is", () => {
  expect(take(0, 5).start).toBe(5);
  expect(take(6, 5).start).toBe(7);
  expect(take(0, 7).start).toBe(7);
});

it("two misses of eight still pass a level, a third doesn't", () => {
  const two = [false, true, true, false, true, true, true, true];
  expect(levelStep(two)).toEqual({ level: 4, nth: 0 });
  expect(levelStep([false, true, true, false, true, true, true, false])).toEqual({ level: 2, nth: 0 });
});

it("a jump test has three lives: the third miss ends it", () => {
  expect([5, 10, 45, 900].map(jumpQuestions)).toEqual([5, 10, 20, 20]);
  const answers = (right: number, missed: number) => [...Array(missed).fill(false), ...Array(right).fill(true)];
  expect([0, 1, 2, 3].map((missed) => livesAfter(answers(4, missed)))).toEqual([3, 2, 1, 0]);
  expect(jumpPassed(answers(17, 2), 20)).toBe(null);
  expect(jumpPassed(answers(18, 2), 20)).toBe(true);
  expect(jumpPassed(answers(0, 3), 20)).toBe(false);
  expect(jumpPassed(answers(17, 3), 20)).toBe(false);
});

it("a jump test with only a few words can't be passed by missing most of them", () => {
  expect(jumpPassed([false, true, false, true, true], 5)).toBe(true);
  expect(jumpPassed([false, true, false], 3)).toBe(false);
  expect(jumpPassed([false], 1)).toBe(false);
});

it("spreads the words asked over the whole list, none twice", () => {
  const list = Array.from({ length: 100 }, (_, i) => i);
  for (let round = 0; round < 50; round++) {
    const picked = spread(list, 20);
    expect(new Set(picked).size).toBe(20);
    picked.forEach((n, i) => expect(Math.floor(n / 5)).toBe(i));
  }
  expect(spread([1, 2, 3], 20)).toEqual([1, 2, 3]);
});

it("every word gets four different meanings, one of them its own", () => {
  for (const word of spread(vocab, 150)) {
    const choices = choicesFor(word, vocab);
    expect(new Set(choices).size).toBe(4);
    expect(choices).toContain(meaningOf(word));
  }
});

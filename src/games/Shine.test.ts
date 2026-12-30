import { expect, it } from "vitest";
import { rightAnswer, shineOfRight } from "./Shine.tsx";

it("shines in the streak's color from 10 in a row, but never over a prize", () => {
  expect(shineOfRight(null, 9)).toBe("");
  expect([10, 15, 20].map((row) => shineOfRight(null, row))).toEqual(["won word-fire", "won word-beam", "won word-star"]);
  expect(shineOfRight({ life: true, seconds: 0 }, 20)).toBe("won gold");
  expect(shineOfRight({ life: false, seconds: 5 }, 20)).toBe("won silver");
});

it("colors the right answer like the streak from 10 in a row, and sage before", () => {
  expect(rightAnswer(0)).toContain("accent"); // shown after a miss
  expect(rightAnswer(9)).toContain("accent");
  expect([10, 15, 20].map(rightAnswer)).toEqual(["right-burns word-fire", "right-burns word-beam", "right-burns word-star"]);
});

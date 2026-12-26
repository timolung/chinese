import { expect, it } from "vitest";
import { dropSize, shrinkTo } from "./shape.ts";

it("shrinks wide things by the same few pixels, and small ones never by much", () => {
  expect(358 * (1 - shrinkTo(358))).toBeCloseTo(11);
  expect(150 * (1 - shrinkTo(150))).toBeCloseTo(11);
  expect(shrinkTo(40)).toBe(0.88);
  expect(shrinkTo(0)).toBe(0.88);
});

it("covers the box from wherever it was touched", () => {
  expect(dropSize(50, 50, 100, 100)).toBeCloseTo(Math.hypot(100, 100));
  expect(dropSize(0, 0, 30, 40)).toBe(100);
  expect(dropSize(30, 40, 30, 40)).toBe(100);
});

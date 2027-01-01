import { expect, it } from "vitest";
import { dropSize, roundPath, shrinkTo } from "./shape.ts";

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

it("draws a circle and a pill by their outline", () => {
  expect(roundPath({ x: 0, y: 0, width: 20, height: 20 })).toMatch(/^M10 0h0a10 10 /);
  expect(roundPath({ x: 5, y: 2, width: 60, height: 20 })).toMatch(/^M15 2h40a10 10 /);
  expect(roundPath({ x: 0, y: 0, width: 60, height: 20 }, 4)).toMatch(/^M4 0h52a4 4 /);
});

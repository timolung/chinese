import { describe, expect, it } from "vitest";
import { paintLevels, slideLevels } from "./paintLevels.ts";

describe("paintLevels", () => {
  it("turns a level on or off", () => {
    expect(paintLevels([1, 3], 2, true)).toEqual([1, 2, 3]);
    expect(paintLevels([1, 3], 3, false)).toEqual([1]);
  });
  it("leaves a level already that way", () => {
    const levels = [1, 3];
    expect(paintLevels(levels, 3, true)).toBe(levels);
    expect(paintLevels(levels, 2, false)).toBe(levels);
  });
});

describe("slideLevels", () => {
  it("turns on from the first level to the finger, either way", () => {
    expect(slideLevels([], { on: true, from: 7, to: 5, lo: 5, hi: 7 })).toEqual([5, 6, 7]);
    expect(slideLevels([3], { on: true, from: 2, to: 4, lo: 2, hi: 4 })).toEqual([2, 3, 4]);
  });
  it("turns off a level slid back from, even one on before", () => {
    // 7 to 5, then back to 6.
    expect(slideLevels([], { on: true, from: 7, to: 6, lo: 5, hi: 7 })).toEqual([6, 7]);
    expect(slideLevels([5], { on: true, from: 7, to: 6, lo: 5, hi: 7 })).toEqual([6, 7]);
  });
  it("turns on a level slid back from in an unselecting slide", () => {
    expect(slideLevels([1, 2, 3], { on: false, from: 1, to: 2, lo: 1, hi: 3 })).toEqual([3]);
    expect(slideLevels([1, 2], { on: false, from: 1, to: 2, lo: 1, hi: 3 })).toEqual([3]);
  });
  it("undoes the whole slide back on the first level, then carries on", () => {
    expect(slideLevels([], { on: true, from: 7, to: 7, lo: 5, hi: 7 })).toEqual([]);
    expect(slideLevels([7], { on: false, from: 7, to: 7, lo: 5, hi: 7 })).toEqual([5, 6, 7]);
    expect(slideLevels([], { on: true, from: 4, to: 2, lo: 2, hi: 6 })).toEqual([2, 3, 4]);
  });
  it("is a tap on one level", () => {
    expect(slideLevels([], { on: true, from: 7, to: 7, lo: 7, hi: 7 })).toEqual([7]);
  });
  it("leaves levels not reached", () => {
    expect(slideLevels([1, 7], { on: true, from: 3, to: 4, lo: 3, hi: 4 })).toEqual([1, 3, 4, 7]);
  });
});

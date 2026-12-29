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
  const all = [1, 2, 3, 4, 5, 6, 7];
  it("turns on from the first level to the finger, either way", () => {
    expect(slideLevels([], { on: true, from: 7, to: 5, dir: -1, lo: 5, hi: 7 })).toEqual([5, 6, 7]);
    expect(slideLevels([3], { on: true, from: 2, to: 4, dir: 1, lo: 2, hi: 4 })).toEqual([2, 3, 4]);
  });
  it("turns off a level slid back from, even one on before", () => {
    // 7 to 5, then back to 6.
    expect(slideLevels([], { on: true, from: 7, to: 6, dir: -1, lo: 5, hi: 7 })).toEqual([6, 7]);
    expect(slideLevels([5], { on: true, from: 7, to: 6, dir: -1, lo: 5, hi: 7 })).toEqual([6, 7]);
  });
  it("undoes all of it back on the first level, 1 and 7 too", () => {
    expect(slideLevels([], { on: true, from: 7, to: 7, dir: -1, lo: 5, hi: 7 })).toEqual([]);
  });
  it("keeps undoing past the first level", () => {
    // All on, 3 to 7 turns them off, back to 1 turns them all on.
    expect(slideLevels(all, { on: false, from: 3, to: 7, dir: 1, lo: 3, hi: 7 })).toEqual([1, 2]);
    expect(slideLevels(all, { on: false, from: 3, to: 1, dir: 1, lo: 1, hi: 7 })).toEqual(all);
    expect(slideLevels([], { on: true, from: 3, to: 1, dir: 1, lo: 1, hi: 5 })).toEqual([]);
  });
  it("is a tap on one level", () => {
    expect(slideLevels([], { on: true, from: 7, to: 7, dir: 0, lo: 7, hi: 7 })).toEqual([7]);
  });
  it("leaves levels not reached", () => {
    expect(slideLevels([1, 7], { on: true, from: 3, to: 4, dir: 1, lo: 3, hi: 4 })).toEqual([1, 3, 4, 7]);
  });
});

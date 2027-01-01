import { describe, expect, it } from "vitest";
import type { Progress, ProgressRow, Vocab } from "../data/types.ts";
import { createInitial } from "../review/sm2.ts";
import { inOrder, isHard, isWaitOver, limitHard, placeOf } from "./order.ts";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 31);
const word = (id: string, freq_rank = 5000) => ({ id, simplified: id, freq_rank }) as Vocab;
// w: its wait; ago: days since its last answer.
const row = (w: number, ago: number, r = "111"): ProgressRow => ({
  ...createInitial("w"),
  status: "learning",
  data: JSON.stringify({ past: { w, r, t: NOW - ago * DAY } }),
});
const order = (progress: Progress, words = Object.keys(progress).map((id) => word(id))) =>
  inOrder(words, progress, Math.random, NOW).map((v) => v.id);

describe("which words come first", () => {
  it("those with the same wait take turns, longest unseen first", () => {
    expect(order({ a: row(9, 10), b: row(9, 12), c: row(9, 11) })).toEqual(["b", "c", "a"]);
  });

  it("those furthest past their wait for its length, then the closest to it", () => {
    expect(order({ old: row(30, 32), young: row(1, 3), not: row(9, 2), almost: row(9, 8) })).toEqual(["young", "old", "almost", "not"]);
  });

  it("the more common one of two alike, by 10% at most", () => {
    const progress = { rare: row(3, 3), common: row(3, 3), later: row(3, 3.7) };
    expect(order(progress, [word("rare", 13_521), word("common", 8), word("later", 40_000)])).toEqual(["later", "common", "rare"]);
    const at = (rank?: number) => placeOf(row(3, 3), word("x", rank), NOW);
    expect([at(8), at(40_000), placeOf(row(3, 3), { id: "x" } as Vocab, NOW)].map((n) => n.toFixed(2))).toEqual(["1.10", "0.90", "0.90"]);
  });

  it("none not met yet, whose wait is never over", () => {
    expect(placeOf(undefined, word("x"), NOW)).toBe(0);
    expect(isWaitOver({ ...row(1, 9), status: "new" }, NOW)).toBe(false);
    expect([isWaitOver(row(2, 2), NOW), isWaitOver(row(2, 1.9), NOW)]).toEqual([true, false]);
  });
});

describe("hard words", () => {
  const ids = (n: number, from: string) => Array.from({ length: n }, (_, i) => `${from}${i}`);
  const progress: Progress = Object.fromEntries([...ids(40, "hard").map((id) => [id, row(1, 9, "1000")]), ...ids(20, "fine").map((id) => [id, row(9, 9)])]);

  it("are those missed often lately", () => {
    expect([isHard(row(1, 1, "1000")), isHard(row(1, 1, "0111")), isHard(undefined)]).toEqual([true, false, false]);
    // No answers saved yet: by its flashcards.
    expect(isHard({ ...createInitial("w"), status: "learning", review_count: 4, correct_count: 1 })).toBe(true);
  });

  it("take only so many places while there are others", () => {
    const line = inOrder(Object.keys(progress).map((id) => word(id)), progress, Math.random, NOW);
    expect(line.slice(0, 40).every((v) => v.id.startsWith("hard"))).toBe(true);
    const picked = (n: number, most: number) => limitHard(line, progress, most).slice(0, n).filter((v) => v.id.startsWith("hard")).length;
    expect([picked(8, 2), picked(10, 3), picked(5, 0), picked(5, -1)]).toEqual([2, 3, 0, 0]);
    expect(picked(30, 2)).toBe(10); // the 20 others are used up
    expect(limitHard(line, progress, 2)).toHaveLength(60);
  });
});

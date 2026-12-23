// Run with: node --test --experimental-strip-types src/data/streak.test.ts

import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { addDays, computeStreaks } from "./streak.ts";

const T = "2026-12-22";

describe("computeStreaks", () => {
  it("counts a streak still alive before studying today", () => {
    const r = computeStreaks(["2026-12-19", "2026-12-20", "2026-12-21"], T);
    assert.deepEqual(r, { current: 3, longest: 3 });
  });
  it("includes today when active", () => {
    assert.equal(computeStreaks(["2026-12-21", T], T).current, 2);
  });
  it("is 0 when the last active day is before yesterday", () => {
    assert.equal(computeStreaks(["2026-12-20"], T).current, 0);
  });
  it("finds the longest run across gaps", () => {
    const days = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-12-20", "2026-12-21", T];
    assert.deepEqual(computeStreaks(days, T), { current: 3, longest: 5 });
  });
  it("handles an empty log", () => {
    assert.deepEqual(computeStreaks([], T), { current: 0, longest: 0 });
  });
  it("crosses month and year boundaries", () => {
    assert.equal(addDays("2026-01-01", -1), "2025-12-31");
    assert.equal(computeStreaks(["2025-12-31", "2026-01-01"], "2026-01-01").current, 2);
  });
});

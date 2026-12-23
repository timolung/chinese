// Month-bucketing tests for the sparkline helper.
// Run with: node --test --experimental-strip-types src/stories/knownGrowth.test.ts

import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { deriveGrowthPoints } from "./knownGrowth.ts";
import type { Progress, ProgressRow } from "../data/types.ts";

function mkRow(id: string, overrides: Partial<ProgressRow>): ProgressRow {
  return {
    id,
    starred: false,
    status: "new",
    ease: 2.5,
    interval_days: 0,
    reps: 0,
    due: "2026-12-17T00:00:00.000Z",
    last_reviewed: "",
    review_count: 0,
    correct_count: 0,
    ...overrides,
  };
}

describe("deriveGrowthPoints", () => {
  it("counts only learned words on the Learned line", () => {
    const progress: Progress = {
      a: mkRow("a", { status: "learned", last_reviewed: "2026-10-05" }),
      b: mkRow("b", { status: "learned", last_reviewed: "2026-11-01" }),
    };
    const pts = deriveGrowthPoints(progress);
    assert.deepEqual(pts.map((p) => p.learned), [1, 2]);
    assert.deepEqual(pts.map((p) => p.newWords), [0, 0]);
  });

  it("counts seen-but-not-yet-learned words on the New Words line", () => {
    const progress: Progress = {
      a: mkRow("a", {
        status: "new",
        story_seen_count: 2,
        story_last_seen: "2026-11-01T00:00:00.000Z",
      }),
      b: mkRow("b", {
        status: "learning",
        last_reviewed: "2026-11-15",
      }),
    };
    const pts = deriveGrowthPoints(progress);
    assert.deepEqual(pts.map((p) => p.learned), [0]);
    assert.deepEqual(pts.map((p) => p.newWords), [2]);
  });

  it("excludes learned words from the New Words line", () => {
    const progress: Progress = {
      a: mkRow("a", {
        status: "learned",
        last_reviewed: "2026-12-01",
        story_seen_count: 5,
        story_last_seen: "2026-11-01T00:00:00.000Z",
      }),
    };
    const pts = deriveGrowthPoints(progress);
    assert.equal(pts.length, 1);
    assert.equal(pts[0].learned, 1);
    assert.equal(pts[0].newWords, 0);
  });

  it("ignores rows that are still status=new with no reading exposure", () => {
    const progress: Progress = {
      a: mkRow("a", { status: "new" }),
      b: mkRow("b", { status: "learned", last_reviewed: "2026-12-01" }),
    };
    const pts = deriveGrowthPoints(progress);
    assert.equal(pts.length, 1);
    assert.equal(pts[0].learned, 1);
    assert.equal(pts[0].newWords, 0);
  });

  it("buckets rows with no usable timestamp under '?' at the front", () => {
    const progress: Progress = {
      a: mkRow("a", { status: "learned", last_reviewed: "", updated_at: "" }),
      b: mkRow("b", { status: "learned", last_reviewed: "2026-12-01" }),
    };
    const pts = deriveGrowthPoints(progress);
    assert.equal(pts[0].label, "?");
    assert.equal(pts[0].learned, 1);
    assert.equal(pts[1].label, "2026-12");
    assert.equal(pts[1].learned, 2);
  });

  it("caps the trailing window to maxMonths", () => {
    const progress: Progress = {};
    for (let i = 0; i < 20; i++) {
      const m = String((i % 12) + 1).padStart(2, "0");
      const year = 2024 + Math.floor(i / 12);
      progress[`w${i}`] = mkRow(`w${i}`, {
        status: "learned",
        last_reviewed: `${year}-${m}-15`,
      });
    }
    const pts = deriveGrowthPoints(progress, 6);
    assert.equal(pts.length, 6);
  });

  it("ignores day: activity rows", () => {
    const base: Progress = {
      a: mkRow("a", { status: "learned", last_reviewed: "2026-11-01" }),
    };
    const withDay: Progress = {
      ...base,
      "day:2026-12-22": mkRow("day:2026-12-22", {
        updated_at: "2026-12-22T10:00:00.000Z",
        cards_done: 4,
        sentences_done: 2,
      }),
    };
    assert.deepEqual(deriveGrowthPoints(withDay), deriveGrowthPoints(base));
  });
});

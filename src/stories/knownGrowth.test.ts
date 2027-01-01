// The lines of the growth chart.

import { describe, it } from "vitest";
import { strict as assert } from "node:assert";
import { deriveGrowthPoints, splitAtCrossings } from "./knownGrowth.ts";
import type { Progress, ProgressRow } from "../data/types.ts";

const TODAY = "2026-12-22";
const noon = (day: string) => new Date(`${day}T12:00`).toISOString();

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
const progress = (...rows: Partial<ProgressRow>[]): Progress =>
  Object.fromEntries(rows.map((r, i) => [`w${i}`, mkRow(`w${i}`, r)]));
const learned = (day: string): Partial<ProgressRow> => ({ status: "learned", last_reviewed: noon(day) });
const read = (day: string): Partial<ProgressRow> => ({ story_seen_count: 2, story_last_seen: noon(day) });
const learnedLine = (p: Progress, today = TODAY) => deriveGrowthPoints(p, today).map((x) => x.learned);
const newLine = (p: Progress, today = TODAY) => deriveGrowthPoints(p, today).map((x) => x.newWords);

describe("deriveGrowthPoints", () => {
  it("keeps a word that was jumped over on its day when its row is saved again", () => {
    const jumped = { status: "learned", updated_at: noon("2026-12-22"), data: JSON.stringify({ jump: Date.parse(noon("2026-12-20")), past: {} }) } as const;
    assert.deepEqual(learnedLine(progress(jumped)), [0, 1, 1, 1]);
  });

  it("has a point for every day, from the one before the first word to today", () => {
    const pts = deriveGrowthPoints(progress(learned("2026-12-19"), learned("2026-12-21")), TODAY);
    assert.deepEqual(pts.map((p) => p.day), [
      "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22",
    ]);
    assert.deepEqual(pts.map((p) => p.learned), [0, 1, 1, 2, 2]);
  });

  it("is a line from the first day on", () => {
    assert.deepEqual(learnedLine(progress(learned(TODAY))), [0, 1]);
  });

  it("counts words read or being learned as new, and learned ones only as learned", () => {
    const p = progress(
      read("2026-12-20"),
      { status: "learning", last_reviewed: noon("2026-12-21") },
      { ...learned(TODAY), ...read("2026-12-20") },
      { status: "new" },
    );
    assert.deepEqual(newLine(p), [0, 1, 2, 2]);
    assert.deepEqual(learnedLine(p), [0, 0, 0, 1]);
  });

  it("starts from the words without a date", () => {
    assert.deepEqual(learnedLine(progress({ status: "learned" }, learned(TODAY))), [1, 2]);
    assert.deepEqual(learnedLine(progress({ status: "learned" })), [1, 1]);
  });

  it("counts a date in the future as today", () => {
    assert.deepEqual(learnedLine(progress(learned("2026-12-24"))), [0, 1]);
  });

  it("goes back a year at most, starting from what was known by then", () => {
    const pts = deriveGrowthPoints(progress(learned("2024-03-01"), learned("2026-12-21")), TODAY);
    assert.equal(pts.length, 366);
    assert.deepEqual([pts[0].learned, pts.at(-1)?.learned], [1, 2]);
  });

  it("is empty without words, whatever other rows there are", () => {
    const day = mkRow("day:2026-12-22", { updated_at: noon(TODAY), cards_done: 4, sentences_done: 2 });
    assert.deepEqual(deriveGrowthPoints({ [day.id]: day }, TODAY), []);
  });
});

describe("splitAtCrossings", () => {
  const split = (...pairs: [number, number][]) =>
    splitAtCrossings(pairs.map(([learned, newWords]) => ({ learned, newWords }))).map((r) => [
      r.learnedOnTop,
      r.points.map((p) => [p.x, p.learned, p.newWords]),
    ]);

  it("keeps lines that never cross in one part, also when they touch", () => {
    assert.deepEqual(split([1, 0], [2, 2], [4, 3]), [[true, [[0, 1, 0], [1, 2, 2], [2, 4, 3]]]]);
  });

  it("cuts where they cross, between two days, each time", () => {
    assert.deepEqual(split([0, 2], [4, 2], [4, 8]), [
      [false, [[0, 0, 2], [0.5, 2, 2]]],
      [true, [[0.5, 2, 2], [1, 4, 2], [1 + 1 / 3, 4, 4]]],
      [false, [[1 + 1 / 3, 4, 4], [2, 4, 8]]],
    ]);
  });
});

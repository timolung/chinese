// Hydration tests for the two reading-exposure fields on ProgressRow.
// Run with: node --test --experimental-strip-types src/data/useProgress.normalize.test.ts

import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { normalizeProgressRow } from "./normalizeProgressRow.ts";

describe("normalizeProgressRow: story_seen_count / story_last_seen", () => {
  it("hydrates as undefined when both fields are absent", () => {
    const row = normalizeProgressRow({ id: "w1" });
    assert.equal(row.story_seen_count, undefined);
    assert.equal(row.story_last_seen, undefined);
  });

  it("hydrates empty string / null sheet cells as undefined, not 0 / ''", () => {
    const rowA = normalizeProgressRow({
      id: "w1",
      story_seen_count: "" as unknown as number,
      story_last_seen: "" as unknown as string,
    });
    assert.equal(rowA.story_seen_count, undefined);
    assert.equal(rowA.story_last_seen, undefined);

    const rowB = normalizeProgressRow({
      id: "w1",
      story_seen_count: null as unknown as number,
      story_last_seen: null as unknown as string,
    });
    assert.equal(rowB.story_seen_count, undefined);
    assert.equal(rowB.story_last_seen, undefined);
  });

  it("round-trips a numeric count from the sheet (string or number)", () => {
    const rowA = normalizeProgressRow({ id: "w1", story_seen_count: 7 });
    assert.equal(rowA.story_seen_count, 7);

    const rowB = normalizeProgressRow({
      id: "w1",
      story_seen_count: "12" as unknown as number,
    });
    assert.equal(rowB.story_seen_count, 12);
  });

  it("round-trips an ISO timestamp for story_last_seen", () => {
    const ts = "2026-12-17T10:00:00.000Z";
    const row = normalizeProgressRow({ id: "w1", story_last_seen: ts });
    assert.equal(row.story_last_seen, ts);
  });

  it("preserves 0 explicitly set (distinct from absent)", () => {
    const row = normalizeProgressRow({ id: "w1", story_seen_count: 0 });
    assert.equal(row.story_seen_count, 0);
  });
});

describe("normalizeProgressRow: cards_done / sentences_done", () => {
  it("hydrates blank cells as undefined and numeric strings as numbers", () => {
    const blank = normalizeProgressRow({
      id: "day:2026-12-22",
      cards_done: "" as unknown as number,
    });
    assert.equal(blank.cards_done, undefined);
    assert.equal(blank.sentences_done, undefined);
    const filled = normalizeProgressRow({
      id: "day:2026-12-22",
      cards_done: "3" as unknown as number,
      sentences_done: 5,
    });
    assert.equal(filled.cards_done, 3);
    assert.equal(filled.sentences_done, 5);
  });
});

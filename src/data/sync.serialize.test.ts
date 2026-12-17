// Confirm that a progress row with optional story_seen_count /
// story_last_seen is serialized as JSON with those fields present when
// set and absent when undefined. Prevents a future refactor from
// accidentally serializing `"story_seen_count": null` or similar.
// Run with: node --test --experimental-strip-types src/data/sync.serialize.test.ts

import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import type { ProgressRow } from "./types.ts";

function row(overrides: Partial<ProgressRow>): ProgressRow {
  return {
    id: "w1",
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

describe("ProgressRow JSON serialization for sync POST body", () => {
  it("omits story_seen_count and story_last_seen when undefined", () => {
    const body = JSON.stringify(row({}));
    assert.equal(body.includes("story_seen_count"), false);
    assert.equal(body.includes("story_last_seen"), false);
  });

  it("includes both fields when populated", () => {
    const body = JSON.stringify(
      row({
        story_seen_count: 3,
        story_last_seen: "2026-12-17T10:00:00.000Z",
      }),
    );
    const parsed = JSON.parse(body) as ProgressRow;
    assert.equal(parsed.story_seen_count, 3);
    assert.equal(parsed.story_last_seen, "2026-12-17T10:00:00.000Z");
  });

  it("serializes 0 (not omitted)", () => {
    const body = JSON.stringify(row({ story_seen_count: 0 }));
    const parsed = JSON.parse(body) as ProgressRow;
    assert.equal(parsed.story_seen_count, 0);
  });
});

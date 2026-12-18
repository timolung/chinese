import { describe, expect, it } from "vitest";
import type { ProgressRow } from "../data/types.ts";
import { difficultyOf, relDays, wordStats } from "./deriveWordStats.ts";

const NOW = Date.parse("2026-12-18T12:00:00Z");
const DAY = 86_400_000;

describe("wordStats", () => {
  it("null when never reviewed", () => {
    expect(wordStats(null)).toBeNull();
    expect(wordStats({ review_count: 0 } as ProgressRow)).toBeNull();
  });

  it("derives counts, difficulty and times", () => {
    const s = wordStats(
      {
        review_count: 12,
        correct_count: 9,
        ease: 1.9,
        status: "learning",
        due: new Date(NOW + 3 * DAY).toISOString(),
        last_reviewed: new Date(NOW - 2 * DAY).toISOString(),
      } as ProgressRow,
      NOW,
    )!;
    expect([s.right, s.wrong, s.pct, s.difficulty]).toEqual([9, 3, 75, "hard"]);
    expect([s.next, s.last]).toEqual(["in 3d", "2d ago"]);
  });

  it("difficulty bands and relative days", () => {
    expect([2.5, 2.1, 1.3].map(difficultyOf)).toEqual(["easy", "medium", "hard"]);
    expect(relDays(new Date(NOW).toISOString(), NOW)).toBe("today");
    expect(relDays(new Date(NOW + DAY).toISOString(), NOW)).toBe("tomorrow");
  });
});

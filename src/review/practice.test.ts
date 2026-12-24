import { describe, expect, it } from "vitest";
import type { ProgressRow } from "../data/types.ts";
import { applyPracticeRating, countRating } from "./practice.ts";
import { missedThisSession, useSession } from "./session.ts";
import { applyRating, isDue, markLearned, toggleStarred, type Rating } from "./sm2.ts";

const now = new Date("2026-12-23T12:00:00Z");
const RIGHT = ["hard", "good", "easy"] as const;

describe("practice", () => {
  it("starts the schedule of a starred word never studied before", () => {
    const starred = toggleStarred(null, "w");
    for (const r of RIGHT) {
      const row = applyPracticeRating(starred, "w", r, now);
      expect(row).toEqual(applyRating(starred, "w", r, now));
      expect(row).toMatchObject({ starred: true, status: "learning" });
      expect(isDue(row, new Date("2027-01-23T12:00:00Z"))).toBe(true);
    }
  });

  it("leaves the schedule of any other word alone, except on Again", () => {
    const known = markLearned(null, "w", now);
    for (const r of RIGHT)
      expect(applyPracticeRating(known, "w", r, now)).toEqual({
        ...known, review_count: 2, correct_count: 2,
      });
    expect(applyPracticeRating(known, "w", "again", now)).toEqual(
      applyRating(known, "w", "again", now),
    );
  });
});

// The way ReviewSession.tsx rates cards, on a session with only this one.
function session(row: ProgressRow | null, ratings: Rating[], at: Date[] = []) {
  useSession.getState().start(["w"], { kind: "due" });
  ratings.forEach((r, i) => {
    const s = useSession.getState();
    const apply = missedThisSession(s, "w") ? countRating : applyRating;
    row = apply(row, "w", r, at[i] ?? now);
    s.recordRating(r);
    s.advance();
  });
  return row!;
}

describe("Again", () => {
  const known = { ...markLearned(null, "w", now), due: now.toISOString() };

  it("isn't undone by a later rating in the same session", () => {
    for (const before of [null, known])
      for (const r of RIGHT) {
        const missed = applyRating(before, "w", "again", now);
        const { review_count, correct_count, ...schedule } = session(before, ["again", r]);
        expect(schedule).toEqual({ ...schedule, status: "learning", interval_days: 1, reps: 0, ease: missed.ease, due: missed.due });
        expect(review_count).toBe(missed.review_count + 1);
        expect(correct_count).toBe(missed.correct_count + 1);
      }
  });

  it("holds past midnight and through several tries", () => {
    const late = new Date(2026, 11, 23, 23, 58);
    const after = new Date(2026, 11, 24, 0, 3);
    const missed = applyRating(known, "w", "again", late);
    const row = session(known, ["again", "again", "good"], [late, after, after]);
    expect(row).toMatchObject({ due: missed.due, ease: missed.ease, interval_days: 1 });
  });

  it("is forgotten when a new session starts", () => {
    session(known, ["again"]);
    useSession.getState().start(["w"], { kind: "due" });
    expect(missedThisSession(useSession.getState(), "w")).toBe(false);
  });
});

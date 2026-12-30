import { describe, expect, it } from "vitest";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import type { ProgressRow } from "../data/types.ts";
import { applyRating, DONE_AFTER, dueByTomorrow, isDone, isDue, markLearned, resetToNew, type Rating } from "./sm2.ts";

const row = normalizeProgressRow({
  id: "w",
  starred: true,
  status: "learning",
  review_count: 2,
  story_seen_count: 5,
  story_last_seen: "2026-12-01T00:00:00.000Z",
});

it.each([
  ["rating", applyRating(row, "w", "good")],
  ["marking known", markLearned(row, "w")],
  ["marking not known", resetToNew(row, "w")],
])("%s keeps the star and the story counts", (_, next) => {
  expect(next).toMatchObject({
    id: "w",
    starred: true,
    story_seen_count: 5,
    story_last_seen: row.story_last_seen,
  });
});

it("rates and marks a word that has no row yet", () => {
  expect(applyRating(null, "w", "good")).toMatchObject({ id: "w", status: "learning", review_count: 1 });
  expect(markLearned(null, "w")).toMatchObject({ id: "w", status: "learned", starred: false });
});

const start = new Date("2026-12-01T12:00:00Z");
const plus = (days: number, from = start) => new Date(from.getTime() + days * 86400000);

// Rate a new word each time it comes due.
function onTime(ratings: Rating[]) {
  let row: ProgressRow | null = null;
  const waits: number[] = [];
  for (const r of ratings) {
    row = applyRating(row, "w", r, row ? new Date(row.due) : start);
    waits.push(row.interval_days);
  }
  return { row: row!, waits };
}

describe("waits", () => {
  it("grow on Good", () => {
    expect(onTime(["good", "good", "good", "good"]).waits).toEqual([3, 8, 20, 50]);
  });

  it("grow on Hard too, without making the word learned", () => {
    const { row, waits } = onTime(["hard", "hard", "hard", "hard", "hard", "hard"]);
    expect(waits).toEqual([1, 2, 3, 4, 5, 6]);
    expect(row.status).toBe("learning");
    // Hard doesn't undo progress either.
    expect(onTime(["good", "good", "hard", "good"]).row.status).toBe("learned");
    expect(applyRating({ ...markLearned(null, "w", start), due: start.toISOString() }, "w", "hard", start).status).toBe("learned");
  });

  it("are longer for each better rating, at any point", () => {
    const rows = [
      null,
      onTime(["again"]).row,
      onTime(["good", "good"]).row,
      { ...onTime(["again"]).row, ease: 1.3 },
      { ...onTime(["good", "good", "good", "good"]).row, ease: 1.3 },
    ];
    for (const row of rows) {
      const now = row ? new Date(row.due) : start;
      const [again, hard, good, easy] = (["again", "hard", "good", "easy"] as const).map(
        (r) => applyRating(row, "w", r, now).interval_days,
      );
      expect(again).toBeLessThanOrEqual(hard);
      expect(hard).toBeLessThan(good);
      expect(good).toBeLessThan(easy);
    }
  });
});

describe("a right answer before the card is due", () => {
  const waiting = { ...onTime(["good", "good", "good", "good"]).row }; // 50 days
  const since = new Date(waiting.last_reviewed);

  it("grows the wait only from the days that had passed", () => {
    const after = (days: number, r: Rating = "good") =>
      applyRating(waiting, "w", r, plus(days, since)).interval_days;
    expect(after(5)).toBe(50);
    expect(after(5, "easy")).toBe(50);
    expect(after(40)).toBe(100);
    expect(after(40, "hard")).toBe(50);
    expect(after(50)).toBe(125);
  });

  it("doesn't make a word learned by repeating it daily", () => {
    let row = applyRating(null, "w", "good", start);
    for (const day of [1, 2, 3, 4]) row = applyRating(row, "w", "good", plus(day));
    expect(row).toMatchObject({ status: "learning", interval_days: 3, reps: 1, ease: 2.5 });
  });

  it("counts in full any time on the day it is due", () => {
    const evening = new Date(2026, 11, 1, 22);
    const row = applyRating(null, "w", "good", evening);
    expect(applyRating(row, "w", "good", new Date(2026, 11, 4, 8)).interval_days).toBe(8);
    expect(applyRating(row, "w", "good", new Date(2026, 11, 3, 23)).interval_days).toBe(5);
  });

  it("still starts over on Again", () => {
    expect(applyRating(waiting, "w", "again", plus(5, since))).toMatchObject({
      status: "learning", interval_days: 1, reps: 0,
    });
  });
});

describe("a word known well", () => {
  const long = new Date("2040-01-01T00:00:00Z");
  const good = (n: number): Rating[] => Array(n).fill("good");
  const done = onTime(good(6)).row;

  it("is never due again after six Good in a row, each when it was due", () => {
    expect(isDue(onTime(good(5)).row, long)).toBe(true);
    expect(done).toMatchObject({ status: "learned", interval_days: 313 });
    expect(isDue(done, long)).toBe(false);
  });

  it("takes two after being marked known, and a wait of exactly the limit isn't enough", () => {
    let row = markLearned(null, "w", start);
    row = applyRating(row, "w", "good", new Date(row.due));
    expect(isDone(row)).toBe(false);
    expect(isDone(applyRating(row, "w", "good", new Date(row.due)))).toBe(true);
    expect(isDone({ ...done, interval_days: DONE_AFTER })).toBe(false);
  });

  it("isn't done by Hard, however often, or by answering again and again too early", () => {
    let row = onTime(good(5)).row;
    for (let i = 0; i < 9; i++) row = applyRating(row, "w", "hard", new Date(row.due));
    expect(row.interval_days).toBe(DONE_AFTER);
    row = onTime(good(4)).row;
    for (let i = 0; i < 9; i++) row = applyRating(row, "w", "good", new Date(row.last_reviewed));
    expect(row.interval_days).toBe(50);
  });

  it("comes back when it is missed, or goes badly in a lesson", () => {
    const missed = applyRating(done, "w", "again", start);
    expect(missed).toMatchObject({ status: "learning", interval_days: 1 });
    expect(isDue(missed, long)).toBe(true);
    for (const now of [start, long]) expect(isDue(dueByTomorrow(done, now), plus(2, now))).toBe(true);
  });
});

describe("bringing a word back tomorrow", () => {
  it("only ever brings it forward", () => {
    const known = markLearned(null, "w", start);
    expect(dueByTomorrow(known, start)).toEqual({
      ...known, interval_days: 1, due: plus(1).toISOString(),
    });
    const missed = applyRating(known, "w", "again", start);
    expect(dueByTomorrow(missed, start)).toBe(missed);
    const overdue = { ...known, due: plus(-3).toISOString() };
    expect(dueByTomorrow(overdue, start)).toBe(overdue);
    const unseen = resetToNew(known, "w");
    expect(dueByTomorrow(unseen, start)).toBe(unseen);
  });
});

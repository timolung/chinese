import { describe, expect, it } from "vitest";
import type { ProgressRow } from "../data/types.ts";
import { applyRating, markLearned, type Rating } from "../review/sm2.ts";
import { grade, nextWord, startRun, type Outcome } from "./engine.ts";
import { OUTCOME, scheduleRating } from "./schedule.ts";

const now = new Date("2026-12-23T12:00:00Z");
const lastWeek = new Date("2026-12-16T12:00:00Z");

// Play a one-word run and return the word's final progress row.
function play(
  row: ProgressRow | null,
  first: Rating,
  later: (Outcome | Rating)[],
) {
  let run = startRun(["w"]);
  const step = (outcome: Outcome, rating?: Rating) => {
    const write = scheduleRating(nextWord(run)!, row, outcome, rating, now);
    if (write) row = applyRating(row, "w", write, now);
    run = grade(run, { outcome, lapsed: write === "again" }, () => true);
  };
  step(OUTCOME[first], first);
  // A rating is a flashcard; an outcome is a sentence exercise.
  for (const o of later)
    o in OUTCOME ? step(OUTCOME[o as Rating], o as Rating) : step(o as Outcome);
  return row;
}

describe("lesson results and the flashcard schedule", () => {
  it("schedules a new word like Learn 5 new, then ignores right answers", () => {
    for (const first of ["again", "hard", "good", "easy"] as const)
      expect(play(null, first, ["correct", "partial", "partial"])).toEqual(
        applyRating(null, "w", first, now),
      );
  });

  it("ignores missed sentences", () => {
    const good = applyRating(null, "w", "good", now);
    expect(play(null, "good", ["miss", "good", "miss"])).toEqual(good);
    const learned = markLearned(null, "w", now);
    expect(play(learned, "good", ["miss"])).toBe(learned);
  });

  it("counts any number of missed flashcards as a single Again", () => {
    const good = applyRating(null, "w", "good", now);
    expect(play(null, "good", ["miss", "again", "again"])).toEqual(
      applyRating(good, "w", "again", now),
    );
  });

  it("does not add a second Again when the first look was already one", () => {
    expect(play(null, "again", ["again", "good"])).toEqual(
      applyRating(null, "w", "again", now),
    );
  });

  it("counts the first flashcard of a studied word as a real review", () => {
    const learned = markLearned(null, "w", lastWeek);
    for (const first of ["again", "hard", "good", "easy"] as const)
      expect(play(learned, first, ["correct", "miss", "good"])).toEqual(
        applyRating(learned, "w", first, now),
      );
  });

  it("changes nothing on a clean redo the same day", () => {
    const learned = markLearned(null, "w", now);
    expect(play(learned, "good", ["correct", "correct", "correct"])).toBe(
      learned,
    );
  });

  it("sends a learned word back to review when missed on a redo", () => {
    const learned = markLearned(null, "w", now);
    expect(play(learned, "again", ["correct"])?.status).toBe("learning");
  });
});

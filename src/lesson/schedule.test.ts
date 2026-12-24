import { describe, expect, it } from "vitest";
import type { ProgressRow } from "../data/types.ts";
import { applyRating, markLearned, type Rating } from "../review/sm2.ts";
import { exercisesDone, grade, MAX_EXERCISES, nextWord, startNextPart, startRun, type Outcome, type Run } from "./engine.ts";
import { applyExtraRating, extraRating, OUTCOME, reviewTomorrow, scheduleRating } from "./schedule.ts";

const now = new Date("2026-12-23T12:00:00Z");
const lastWeek = new Date("2026-12-16T12:00:00Z");

// Grade, going straight on when a part ends.
function step(...args: Parameters<typeof grade>): Run {
  const r = grade(...args);
  return nextWord(r) || exercisesDone(r) ? r : startNextPart(r);
}

// Play a one-word run and return the word's final progress row.
function play(
  row: ProgressRow | null,
  first: Rating,
  later: (Outcome | Rating)[],
) {
  let run = startRun(["w"]);
  const answer = (outcome: Outcome, rating?: Rating) => {
    const write = scheduleRating(nextWord(run)!, row, outcome, rating, now);
    if (write) row = applyRating(row, "w", write, now);
    run = step(run, { outcome, lapsed: write === "again" }, () => true);
  };
  answer(OUTCOME[first], first);
  // A rating is a flashcard; an outcome is a sentence exercise.
  for (const o of later)
    o in OUTCOME ? answer(OUTCOME[o as Rating], o as Rating) : answer(o as Outcome);
  return row;
}

describe("lesson results and the flashcard schedule", () => {
  it("schedules a new word like Learn 5 new, then ignores right answers", () => {
    for (const first of ["again", "hard", "good", "easy"] as const)
      expect(play(null, first, ["correct", "partial", "partial"])).toEqual(
        applyRating(null, "w", first, now),
      );
  });

  it("never rates a word by its sentences", () => {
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

  it("counts a flashcard missed in a later part, on another day", () => {
    const word = { shown: 4, lapsed: true };
    const missed = applyRating(null, "w", "again", lastWeek);
    expect(scheduleRating(word, missed, "miss", "again", now)).toBe("again");
    expect(scheduleRating(word, missed, "miss", "again", lastWeek)).toBeNull();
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

describe("words to review tomorrow", () => {
  // Whether each answer of a one-word lesson brings the word back.
  function brought(outcomes: Outcome[]): boolean[] {
    let run = startRun(["w"]);
    return outcomes.map((outcome) => {
      run = step(run, { outcome }, () => true);
      return reviewTomorrow(run.words[0], outcome);
    });
  }

  it("are those that miss two sentences, not one", () => {
    expect(brought(["correct", "miss", "correct"])).toEqual([false, false, false]);
    expect(brought(["correct", "miss", "correct", "correct", "miss"]).at(-1)).toBe(true);
  });

  it("don't include ones that only missed translations", () => {
    const c = "correct";
    expect(brought([c, c, c, "miss", c, c, "miss"])).not.toContain(true);
  });

  it("include any that are set aside", () => {
    const partial = Array<Outcome>(MAX_EXERCISES).fill("partial");
    let run = startRun(["w"]);
    for (const outcome of ["miss", ...partial] as Outcome[]) {
      if (!nextWord(run)) break;
      run = step(run, { outcome: run.turn % 3 === 1 ? "miss" : outcome }, () => true);
    }
    expect(run.words[0].state).toBe("aside");
    expect(reviewTomorrow(run.words[0], "partial")).toBe(true);
  });
});

describe("flashcards of words from outside the lesson", () => {
  const learned = markLearned(null, "w");
  const later = { ...learned, due: "2999-01-01T00:00:00.000Z" };
  const due = { ...learned, due: "2020-01-01T00:00:00.000Z" };

  it("only count as practice when the word isn't due", () => {
    expect(extraRating(later, "good")).toBeNull();
    const row = applyExtraRating(later, "w", "good");
    expect(row).toMatchObject({ due: later.due, interval_days: later.interval_days, status: "learned" });
    expect(row.review_count).toBe(later.review_count + 1);
  });

  it("count as its review when it is due, or when it was forgotten", () => {
    expect(extraRating(due, "good")).toBe("good");
    expect(Date.parse(applyExtraRating(due, "w", "good").due)).toBeGreaterThan(Date.now());
    expect(extraRating(later, "again")).toBe("again");
    expect(applyExtraRating(later, "w", "again").due < later.due).toBe(true);
  });
});

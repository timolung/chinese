import { describe, expect, it } from "vitest";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import { grade, nextWord, skipTranslate, STAGES, startNextPart, startRun, type Outcome, type Run } from "./engine.ts";
import { completedRow, lessonFromRow, lessonIdFor, newLessonRow } from "./lessonRows.ts";
import { resultsOf } from "./lessonResults.ts";

const ids = ["a", "b", "c", "d", "e"];
const id = lessonIdFor(ids);
const run: Run = {
  turn: 27,
  words: startRun(ids).words.map((w, i) => ({
    ...w,
    misses: [0, 2, 0, 9, 1][i],
    state: i === 3 ? "aside" : "done",
  })),
};

describe("lesson results", () => {
  it("survive being saved to the sheet and read back", () => {
    const row = completedRow(newLessonRow(id), id, new Date(), resultsOf(run));
    // The sheet may hand numbers back as strings.
    const back = normalizeProgressRow(
      Object.fromEntries(Object.entries(row).map(([k, v]) => [k, String(v ?? "")])),
    );
    expect(lessonFromRow(back).results).toEqual({
      exercises: 27,
      words: [
        { id: "a", misses: 0, aside: false },
        { id: "b", misses: 2, aside: false },
        { id: "c", misses: 0, aside: false },
        { id: "d", misses: 9, aside: true },
        { id: "e", misses: 1, aside: false },
      ],
      award: null,
    });
  });

  it("are null for lessons finished before they were saved", () => {
    expect(lessonFromRow(completedRow(null, id)).results).toBeNull();
  });
});

describe("awards", () => {
  // Plays every part of a lesson; `on` picks what happens at each exercise.
  function play(on: (stage: string, nth: number) => Outcome | "skip") {
    let r = startRun(ids);
    for (let nth = 0; ; nth++) {
      while (!nextWord(r) && (r.part ?? 0) < 3) r = startNextPart(r);
      if (!nextWord(r)) break;
      const what = on(STAGES[nextWord(r)!.stage], nth);
      r = what === "skip" ? skipTranslate(r) : grade(r, { outcome: what }, () => true);
    }
    const saved = lessonFromRow(completedRow(null, id, new Date(), resultsOf(r))).results!;
    expect(saved).toEqual(resultsOf(r));
    return saved;
  }
  const once = (stage: string, outcome: Outcome | "skip") => {
    let done = false;
    return (s: string, nth: number) =>
      s === stage && !done && nth >= 5 ? ((done = true), outcome) : "correct";
  };

  it("perfect when everything is right, translations included", () => {
    expect(play(() => "correct").award).toBe("perfect");
    // Not knowing a new word on its first flashcard isn't a miss.
    expect(play((_, nth) => (nth < 5 ? "miss" : "correct")).award).toBe("perfect");
  });
  it("great when only translations were skipped, close or missed", () => {
    expect(play((s) => (s === "translate" ? "skip" : "correct")).award).toBe("great");
    for (const what of ["skip", "partial", "miss"] as const)
      expect(play(once("translate", what)).award).toBe("great");
  });
  it("none after any other miss", () => {
    expect(play(once("fill", "miss")).award).toBeNull();
    expect(play((s, nth) => (s === "translate" ? "skip" : nth === 11 ? "miss" : "correct")).award).toBeNull();
  });
  it("gives older lessons without misses at least great", () => {
    const row = { ...completedRow(null, id), review_count: 20, reps: 100000, correct_count: 100000 };
    expect(lessonFromRow(row).results?.award).toBe("great");
    expect(lessonFromRow({ ...row, reps: 100100 }).results?.award).toBeNull();
  });
});

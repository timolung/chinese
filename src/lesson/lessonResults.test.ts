import { describe, expect, it } from "vitest";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import { startRun, type Run } from "./engine.ts";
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
    });
  });

  it("are null for lessons finished before they were saved", () => {
    expect(lessonFromRow(completedRow(null, id)).results).toBeNull();
  });
});

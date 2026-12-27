import { describe, expect, it } from "vitest";
import type { ProgressRow } from "../data/types.ts";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import { applyRating } from "../review/sm2.ts";
import { deriveGrowthPoints } from "../stories/knownGrowth.ts";
import {
  completedRow,
  lessonFromRow,
  lessonIdFor,
  listLessons,
  newLessonRow,
} from "./lessonRows.ts";

const ids = ["hsk3-1-438", "hsk3-1-302", "hsk3-7-3767"];
const id = lessonIdFor(ids);
const mon = new Date("2026-12-21T10:00:00Z");
const wed = new Date("2026-12-23T10:00:00Z");

// What comes back from the sheet: loosely typed values.
const roundTrip = (r: ProgressRow) =>
  normalizeProgressRow(JSON.parse(JSON.stringify(r)));

describe("lesson rows", () => {
  it("keep words and creation date through a sync", () => {
    expect(lessonFromRow(roundTrip(newLessonRow(id, mon)))).toEqual({
      id,
      wordIds: ids,
      created: mon.toISOString(),
      completed: null,
      results: null,
      marked: false,
    });
  });

  it("completing sets only the completion date", () => {
    const done = roundTrip(completedRow(newLessonRow(id, mon), id, wed));
    expect(lessonFromRow(done)).toMatchObject({
      created: mon.toISOString(),
      completed: wed.toISOString(),
    });
    expect(done.status).toBe("new");
    expect(done.starred).toBe(false);
  });

  it("list newest first and ignore other rows", () => {
    const other = lessonIdFor(["x"]);
    const rows = [
      newLessonRow(id, mon),
      newLessonRow(other, wed),
      normalizeProgressRow({ id: "story:abc", starred: true }),
      applyRating(null, "hsk3-1-438", "good", mon),
    ];
    const progress = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(listLessons(progress).map((l) => l.id)).toEqual([other, id]);
  });

  it("do not show up in the growth chart", () => {
    const words = { w: applyRating(null, "w", "good", mon) };
    const lesson = completedRow(newLessonRow(id, mon), id, wed);
    lesson.updated_at = wed.toISOString();
    expect(deriveGrowthPoints({ ...words, [id]: lesson })).toEqual(
      deriveGrowthPoints(words),
    );
  });
});

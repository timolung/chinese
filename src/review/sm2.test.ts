import { expect, it } from "vitest";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import { applyRating, markLearned, resetToNew } from "./sm2.ts";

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

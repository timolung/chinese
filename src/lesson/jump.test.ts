import { expect, it } from "vitest";
import type { Progress, ProgressRow, Vocab } from "../data/types.ts";
import { applyRating, isDue, toggleStarred } from "../review/sm2.ts";
import { jumpRows, undoRows, wasJumped } from "./jump.ts";
import { lessonFromRow, lessonIdFor, newLessonRow } from "./lessonRows.ts";
import { pathLessons } from "./nextFive.ts";

const NOW = Date.UTC(2026, 11, 30, 12);
const vocab = Array.from({ length: 20 }, (_, i) => ({ id: `w${i}`, simplified: `字${i}`, hsk_level: 1 }) as unknown as Vocab);
const lessons = pathLessons(vocab, {}, new Set(), 4).map((words) => ({ id: lessonIdFor(words), words }));
const save = (progress: Progress, rows: ProgressRow[]): Progress =>
  ({ ...progress, ...Object.fromEntries(rows.map((r) => [r.id, r])) });
const jump = (progress: Progress = {}, count = 2, missed: string[] = []) =>
  save(progress, jumpRows(progress, lessons.slice(0, count), new Set(missed), NOW));

it("the lessons before are done and their words learned, and the path goes on after them", () => {
  const after = jump();
  for (const l of lessons.slice(0, 2)) {
    expect(lessonFromRow(after[l.id])).toMatchObject({ completed: new Date(NOW).toISOString(), marked: true, results: null });
    expect(wasJumped(after[l.id])).toBe(true);
    for (const w of l.words) expect(after[w].status).toBe("learned");
  }
  expect(Date.parse(after[lessons[0].id].due)).toBeLessThan(Date.parse(after[lessons[1].id].due));
  expect(pathLessons(vocab, after, new Set(), 1)[0]).toEqual(lessons[2].words);
});

it("none of the words ever comes due, until one is missed", () => {
  const after = jump();
  const inTenYears = new Date(NOW + 3650 * 86_400_000);
  const [first, second] = lessons[0].words;
  for (const w of lessons[0].words) expect(isDue(after[w], inTenYears)).toBe(false);
  expect(isDue(applyRating(after[first], first, "again", new Date(NOW)), inTenYears)).toBe(true);
  expect(isDue(applyRating(after[second], second, "good", new Date(NOW)), inTenYears)).toBe(false);
});

it("a word missed in the test stays new and comes up first", () => {
  const word = lessons[1].words[2];
  const after = jump({}, 2, [word]);
  expect(after[word]).toBeUndefined();
  expect(pathLessons(vocab, after, new Set(), 1)[0]).toContain(word);
});

it("leaves learned words and stars alone", () => {
  const [known, starred] = lessons[0].words;
  const before = save({}, [{ ...applyRating(null, known, "good"), status: "learned" }, toggleStarred(null, starred)]);
  const after = jump(before);
  expect(after[known]).toEqual(before[known]);
  expect(after[starred]).toMatchObject({ starred: true, status: "learned" });
});

it("can be taken back, without what was done since", () => {
  const [again, untouched] = lessons[0].words;
  let after = jump();
  after = save(after, [applyRating(after[again], again, "again", new Date(NOW))]);
  const back = save(after, undoRows(after, lessons[1].id));
  expect(back[untouched].status).toBe("new");
  expect(back[again].status).toBe("learning");
  expect(lessonFromRow(back[lessons[0].id])).toMatchObject({ completed: null, marked: false });
  expect(Object.values(back).some((row) => wasJumped(row))).toBe(false);
  // The word that was missed isn't new any more, so only the others make up the next lessons.
  expect(pathLessons(vocab, back, new Set(), 9).flat()).toHaveLength(19);
});

it("a jump only takes back itself, not an earlier one", () => {
  const first = jump({}, 1);
  const both = save(first, jumpRows(first, lessons.slice(1, 3), new Set(), NOW + 1000));
  const back = save(both, undoRows(both, lessons[2].id));
  expect(wasJumped(back[lessons[0].id])).toBe(true);
  expect(lessonFromRow(back[lessons[1].id]).completed).toBe(null);
});

it("a lesson under way is done too, and its words come up again when that is taken back", () => {
  const [{ id, words }] = lessons;
  const before = save({}, [
    { ...newLessonRow(id, new Date(NOW - 5000)), data: '{"run":{"words":[],"turn":3},"at":1}' },
    applyRating(null, words[0], "again", new Date(NOW - 5000)),
  ]);
  const after = jump(before);
  expect(after[id]).toMatchObject({ due: before[id].due, last_reviewed: new Date(NOW).toISOString() });
  expect(after[words[0]].status).toBe("learned");
  const back = save(after, undoRows(after, id, new Date(NOW)));
  expect(back[words[0]]).toMatchObject({ status: "learning", review_count: 1 });
  expect(isDue(back[words[0]], new Date(NOW))).toBe(true);
});

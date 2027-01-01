import { expect, it } from "vitest";
import type { Progress, ProgressRow, Vocab } from "../data/types.ts";
import { applyRating, isDue, toggleStarred } from "../review/sm2.ts";
import { jumpRows, resetRows, wasJumped, wasTouched } from "./jump.ts";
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
    expect(wasJumped(after, l.id)).toBe(true);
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

const reset = (progress: Progress, from: number, to = 2) =>
  save(progress, resetRows(progress, lessons.slice(from, to).map((l) => l.id), NOW + 5000));

it("skipped lessons can be put back, without what was done since", () => {
  const [again, good, untouched] = lessons[0].words;
  let after = jump();
  after = save(after, [applyRating(after[again], again, "again", new Date(NOW)), applyRating(after[good], good, "good", new Date(NOW))]);
  const back = reset(after, 0);
  expect(back[untouched].status).toBe("new");
  expect(back[again].status).toBe("learning");
  expect(back[good].status).toBe("learned");
  expect(lessonFromRow(back[lessons[0].id])).toMatchObject({ completed: null, marked: false });
  expect(lessons.some((l) => wasJumped(back, l.id))).toBe(false);
  // The two answered since aren't new any more, so the others make up the next lessons.
  expect(pathLessons(vocab, back, new Set(), 9).flat()).toHaveLength(18);
});

it("puts back only the lessons from there on, and the path goes on with the same one", () => {
  const back = reset(jump({}, 3), 1, 3);
  expect(wasJumped(back, lessons[0].id)).toBe(true);
  for (const w of lessons[0].words) expect(back[w].status).toBe("learned");
  expect(pathLessons(vocab, back, new Set(), 3)).toEqual(lessons.slice(1, 4).map((l) => l.words));
});

it("the waits of past words are kept, but for words that are new again", () => {
  const [answered, learning, before, untouched] = lessons[0].words;
  const past = (t: number) => JSON.stringify({ past: { w: 3, r: "101", t } });
  let after = jump(save({}, [learning, before].map((w) => ({ ...applyRating(null, w, "again", new Date(NOW - 9e7)), data: past(NOW - 9e7) }))));
  expect(JSON.parse(after[learning].data!)).toEqual({ jump: NOW, ...JSON.parse(past(NOW - 9e7)) });
  // In a sentence of a later lesson, so its flashcard has no review.
  after = save(after, [{ ...after[answered], data: JSON.stringify({ jump: NOW, ...JSON.parse(past(NOW + 1000)) }) }]);
  const back = reset(after, 0);
  expect(back[answered]).toMatchObject({ status: "learned", data: past(NOW + 1000) });
  expect(back[learning]).toMatchObject({ status: "learning", data: past(NOW - 9e7) });
  expect(back[untouched]).toMatchObject({ status: "new", data: "" });
});

it("a lesson put back can be jumped over again", () => {
  const again = jump(reset(jump(), 0));
  for (const l of lessons.slice(0, 2)) expect(wasJumped(again, l.id)).toBe(true);
  expect(pathLessons(vocab, again, new Set(), 1)[0]).toEqual(lessons[2].words);
});

it("a skipped lesson that was only opened still counts as skipped, one that was done doesn't", () => {
  const [{ id }] = lessons;
  const after = jump();
  const opened = save(after, [{ ...after[id], data: '{"run":{"words":[],"turn":0},"at":1,"marked":true}' }]);
  expect(wasJumped(opened, id)).toBe(true);
  expect(wasJumped(save(after, [{ ...after[id], data: '{"seen":{}}' }]), id)).toBe(false);
  expect(reset(opened, 0)[id]).toMatchObject({ last_reviewed: "", data: "" });
});

it("a lesson under way is done too, and its words come up again when that is put back", () => {
  const [{ id, words }] = lessons;
  const before = save({}, [
    { ...newLessonRow(id, new Date(NOW - 5000)), data: '{"run":{"words":[],"turn":3},"at":1}' },
    applyRating(null, words[0], "again", new Date(NOW - 5000)),
  ]);
  const after = jump(before);
  expect(after[id]).toMatchObject({ due: before[id].due, last_reviewed: new Date(NOW).toISOString() });
  expect(after[words[0]].status).toBe("learned");
  const back = save(after, resetRows(after, [id], NOW));
  expect(back[words[0]]).toMatchObject({ status: "learning", review_count: 1 });
  expect(isDue(back[words[0]], new Date(NOW))).toBe(true);
});

it("a lesson put back leaves the list of lessons, unless one of its words was met since", () => {
  const after = jump();
  const met = lessons[1].words[0];
  const back = reset(save(after, [applyRating(after[met], met, "again", new Date(NOW))]), 0);
  expect(lessons.slice(0, 2).map((l) => wasTouched(back, lessonFromRow(back[l.id])))).toEqual([false, true]);
  expect(wasTouched(after, lessonFromRow(after[lessons[0].id]))).toBe(true);
});

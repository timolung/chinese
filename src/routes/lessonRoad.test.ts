import { expect, it } from "vitest";
import type { Progress, Vocab } from "../data/types.ts";
import { startRun, type Run } from "../lesson/engine.ts";
import { completedRow, lessonFromRow, lessonIdFor, newLessonRow } from "../lesson/lessonRows.ts";
import { toFiveParts } from "../lesson/parts.ts";
import { learnOrder } from "../review/queries.ts";
import { applyRating } from "../review/sm2.ts";
import { lessonRoad, partsDone } from "./lessonRoad.ts";

const vocab = Array.from({ length: 40 }, (_, i) => ({ id: `w${i}`, simplified: `字${i}`, hsk_level: 1, english: ["x"], pinyin: "zì" }) as unknown as Vocab);
const ids = learnOrder(vocab).map((v) => v.id);
const words = (n: number) => ids.slice(n * 5, n * 5 + 5);
const learned = (count: number): Progress =>
  Object.fromEntries(ids.slice(0, count).map((id) => [id, { ...applyRating(null, id, "good"), status: "learned" as const }]));
const saved = (n: number, done: boolean, day = n + 1) => {
  const row = newLessonRow(lessonIdFor(words(n)), new Date(2026, 0, day));
  return lessonFromRow(done ? completedRow(row, row.id) : row);
};
const at = (n: number, change: Partial<Run>, touched = 1) =>
  ({ [lessonIdFor(words(n))]: { run: { ...startRun(words(n)), turn: 3, ...change }, at: touched } });

it("someone new sees the lesson to do now and one to come, and no town for words known before", () => {
  const { road, now } = lessonRoad(vocab, learned(10), [], {});
  expect(road.map((l) => l.words)).toEqual([words(2), words(3)]);
  expect(now).toBe(0);
  expect(partsDone(road[0])).toBe(0);
});

it("finished lessons come first in the order they were created, then the one to do now and one to come", () => {
  const { road, now } = lessonRoad(vocab, learned(10), [saved(1, true), saved(0, true)], {});
  expect(road.map((l) => l.words)).toEqual([words(0), words(1), words(2), words(3)]);
  expect(road.map(partsDone)).toEqual([5, 5, 0, 0]);
  expect(now).toBe(2);
});

it("opens at the lesson touched last, with the buildings of the parts done", () => {
  const lessons = [saved(2, false), saved(1, false), saved(0, true)];
  const { road, now } = lessonRoad(vocab, learned(15), lessons, { ...at(1, { part: 2 }, 5), ...at(2, { part: 4 }, 9) });
  expect(road.map(partsDone)).toEqual([5, 2, 4, 0]);
  expect(now).toBe(2);
});

it("a lesson being redone keeps its place, and shows how far it is again", () => {
  const { road, now } = lessonRoad(vocab, learned(10), [saved(1, true), saved(0, true)], at(0, { part: 1 }));
  expect(road.map(partsDone)).toEqual([1, 5, 0]);
  expect(now).toBe(0);
});

it("a lesson saved but not begun has no town yet", () => {
  expect(lessonRoad(vocab, {}, [saved(3, false)], at(3, { turn: 0 })).road.map((l) => l.words)).toEqual([words(0), words(1)]);
});

it("a lesson begun when there were three parts has a town too", () => {
  const old = { ...startRun(words(0)), plan: undefined, part: 1, turn: 9 } as Run;
  const { road } = lessonRoad(vocab, learned(5), [saved(0, false)], at(0, toFiveParts(old)));
  expect(partsDone(road[0])).toBe(1);
});

it("with every word seen, nothing is left to do", () => {
  const { road, now } = lessonRoad(vocab, learned(40), [saved(0, true)], {});
  expect(road).toHaveLength(1);
  expect(now).toBe(-1);
});

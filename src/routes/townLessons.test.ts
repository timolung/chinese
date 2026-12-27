import { expect, it } from "vitest";
import type { Progress, Vocab } from "../data/types.ts";
import { startRun } from "../lesson/engine.ts";
import { completedRow, lessonFromRow, newLessonRow } from "../lesson/lessonRows.ts";
import { learnOrder } from "../review/queries.ts";
import { applyRating } from "../review/sm2.ts";
import { townLessons } from "./townLessons.ts";

const vocab = Array.from({ length: 80 }, (_, i) => ({ id: `w${i}`, simplified: `字${i}`, hsk_level: 1, english: ["x"], pinyin: "zì" }) as unknown as Vocab);
const ids = learnOrder(vocab).map((v) => v.id);
const learn = (words: string[]): Progress =>
  Object.fromEntries(words.map((id) => [id, { ...applyRating(null, id, "good"), status: "learned" as const }]));

it("known words come first, then finished lessons, the one begun, and the path to the end of the town", () => {
  const id = `lesson:${ids.slice(0, 5)}`;
  const finished = lessonFromRow(completedRow(newLessonRow(id), id));
  const begun = `lesson:${ids.slice(5, 10)}`;
  const all = townLessons(vocab, learn(ids.slice(0, 22)), [finished], [[begun, { run: startRun(ids.slice(5, 10)), at: 1 }]]);
  // 22 known, 5 in the finished lesson and 5 in the one begun: 12 left are two buildings.
  expect(all.map((b) => b.state)).toEqual(["knew", "knew", "done", "going", "next", "todo", "todo", "todo", "todo", "todo"]);
  expect(all.map((b) => b.stage)).toEqual([4, 4, 4, 1, 0, 0, 0, 0, 0, 0]);
});

it("someone new starts at the first plot", () => {
  const all = townLessons(vocab, {}, [], []);
  expect(all).toHaveLength(10);
  expect(all[0]).toMatchObject({ state: "next", words: ids.slice(0, 5) });
});

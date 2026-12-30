import { expect, it } from "vitest";
import type { Progress, Vocab } from "../data/types.ts";
import { startRun } from "../lesson/engine.ts";
import { completedRow, lessonFromRow, newLessonRow } from "../lesson/lessonRows.ts";
import { learnOrder } from "../review/queries.ts";
import { applyRating } from "../review/sm2.ts";
import { townLessons, townsOf } from "./townLessons.ts";

const vocab = Array.from({ length: 80 }, (_, i) => ({ id: `w${i}`, simplified: `字${i}`, hsk_level: 1, english: ["x"], pinyin: "zì" }) as unknown as Vocab);
const ids = learnOrder(vocab).map((v) => v.id);
const learn = (words: string[]): Progress =>
  Object.fromEntries(words.map((id) => [id, { ...applyRating(null, id, "good"), status: "learned" as const }]));

it("known words come first, then finished lessons, the one begun, and a preview of the next ten lessons", () => {
  const id = `lesson:${ids.slice(0, 5)}`;
  const finished = lessonFromRow(completedRow(newLessonRow(id), id));
  const begun = `lesson:${ids.slice(5, 10)}`;
  const all = townLessons(vocab, learn(ids.slice(0, 22)), [finished], [[begun, { run: startRun(ids.slice(5, 10)), at: 1 }]]);
  // All 12 remaining known words stay visible, including the last two.
  expect(all.slice(0, 6).map((b) => b.state)).toEqual(["knew", "knew", "knew", "done", "going", "next"]);
  expect(all[2].words).toHaveLength(2);
  expect(all.slice(0, 6).map((b) => b.stage)).toEqual([4, 4, 4, 4, 1, 0]);
  expect(all.slice(0, 6).map((b) => b.part)).toEqual([undefined, undefined, undefined, undefined, 1, undefined]);
  expect(all.slice(6).filter((b) => b.state === "todo")).toHaveLength(9);
});

it("someone new starts at the first plot", () => {
  const all = townLessons(vocab, {}, [], []);
  expect(all).toHaveLength(10);
  expect(all[0]).toMatchObject({ state: "next", words: ids.slice(0, 5) });
});

it("keeps arbitrary saved lessons intact and groups sections by broad theme", () => {
  const byId = new Map(["clothing", "home", "nature", undefined].map((section, i) =>
    [ids[i], { ...vocab[i], section }] as const,
  ));
  const saved = [[0], [1], [2, 0], [3]].map((indices) => ({
    state: "done" as const, words: indices.map((i) => ids[i]), stage: 4,
  }));
  const towns = townsOf(saved, byId);
  expect(towns.map((t) => t.theme)).toEqual(["Physical goods", "Mixed topics", "General vocabulary"]);
  expect(towns[0].lessons).toEqual(saved.slice(0, 2));
  expect(towns.flatMap((t) => t.lessons)).toEqual(saved);
});

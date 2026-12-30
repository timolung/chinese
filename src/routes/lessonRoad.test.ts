import { expect, it } from "vitest";
import type { Progress, Vocab } from "../data/types.ts";
import { startRun, type Run } from "../lesson/engine.ts";
import { jumpRows, resetRows } from "../lesson/jump.ts";
import { completedRow, lessonFromRow, lessonIdFor, listLessons, newLessonRow } from "../lesson/lessonRows.ts";
import { toFiveParts } from "../lesson/parts.ts";
import { learnOrder } from "../review/queries.ts";
import { applyRating } from "../review/sm2.ts";
import { lessonRoad as fullRoad, lessonsBefore, lessonsBelow, partsDone, roadLevels, skippedFrom, type RoadLesson } from "./lessonRoad.ts";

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

// Up to the first lesson after the one to do now.
const lessonRoad = (...args: Parameters<typeof fullRoad>) => {
  const { road, now } = fullRoad(...args);
  const end = Math.max(now, road.findLastIndex((l) => l.part || l.lesson)) + 2;
  return { road: road.slice(0, end), now };
};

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

const levels = Array.from({ length: 100 }, (_, i) => ({ ...vocab[0], id: `v${i}`, simplified: `词${i}`, hsk_level: 1 + Math.floor(i / 25) }) as Vocab);
const byId = new Map(levels.map((v) => [v.id, v]));
const underWay = (words: string[]) => {
  const row = newLessonRow(lessonIdFor(words), new Date(2026, 0, 1));
  return [[lessonFromRow(row)], { [row.id]: { run: { ...startRun(words), turn: 3 }, at: 1 } }] as const;
};

it("shows every lesson to come, level by level", () => {
  const { road } = fullRoad(levels, {}, [], {});
  expect(road.flatMap((l) => l.words).sort()).toEqual(levels.map((v) => v.id).sort());
  expect(roadLevels(road, byId)).toEqual([1, 2, 3, 4].map((level, i) => ({ level, at: i * 5, left: 5, skipped: 0 })));
  const begun = fullRoad(levels, {}, ...underWay(["v0", "v1", "v2", "v3", "v4"])).road;
  expect(roadLevels(begun, byId)[0]).toEqual({ level: 1, at: 1, left: 4, skipped: 0 });
});

it("a jump passes over the lessons to come before it", () => {
  const { road } = fullRoad(levels, {}, [], {});
  expect(lessonsBefore(road, road[3].id, byId)).toEqual(road.slice(0, 3));
  expect(lessonsBefore(road, road[0].id, byId)).toEqual([]);
  expect(lessonsBefore(road, "lesson:gone", byId)).toEqual([]);
});

it("a jump also passes over a lesson under way, unless its words are harder", () => {
  const easy = fullRoad(levels, {}, ...underWay(["v0", "v1", "v2", "v3", "v4"])).road;
  expect(lessonsBefore(easy, easy[2].id, byId).map((l) => l.id)).toEqual([easy[0].id, easy[1].id]);
  expect(lessonsBefore(easy, easy[0].id, byId)).toEqual([]); // it is the one to do
  const photo = fullRoad(levels, {}, ...underWay(["v80", "v81"])).road;
  expect(lessonsBefore(photo, photo[2].id, byId).map((l) => l.id)).toEqual([photo[1].id]);
});

it("starting at a level passes over every word of the levels below, and none of its own", () => {
  const [lessons, runs] = underWay(["v0", "v1", "v2", "v3", "v4"]);
  const { road } = fullRoad(levels, {}, lessons, runs);
  const skipped = lessonsBelow(3, levels, {}, road, byId);
  expect(skipped.flatMap((l) => l.words).sort()).toEqual(levels.slice(0, 50).map((v) => v.id).sort());
  expect(new Set(skipped.map((l) => l.id)).size).toBe(10);
});

// A learner who jumps, does lessons and goes back, on 5 lessons a level.
function learner() {
  let progress: Progress = {};
  let now = Date.UTC(2026, 11, 30);
  const save = (rows: Progress[string][]) => {
    now += 60_000;
    progress = { ...progress, ...Object.fromEntries(rows.map((r) => [r.id, r])) };
  };
  const road = () => fullRoad(levels, progress, listLessons(progress), {});
  const firstOf = (level: number) => road().road[roadLevels(road().road, byId).find((l) => l.level === level)!.at];
  return {
    road,
    firstOf,
    jumpTo: (level: number) => save(jumpRows(progress, lessonsBelow(level, levels, progress, road().road, byId), new Set(), now)),
    resetTo: (level: number) => save(resetRows(progress, skippedFrom(road().road, firstOf(level).id), now)),
    doNext: () => {
      const { road: all, now: at } = road();
      const row = newLessonRow(all[at].id, new Date(now));
      save([
        ...all[at].words.map((id) => applyRating(progress[id] ?? null, id, "easy", new Date(now))),
        { ...completedRow(row, row.id, new Date(now)), data: '{"seen":{}}' },
      ]);
      return all[at].id;
    },
    // How the road looks: d done, s skipped, and the level of each lesson to come.
    look: () => road().road.map((l) => (l.skipped ? "s" : l.lesson ? "d" : byId.get(l.words[0])!.hsk_level)).join(""),
    next: () => byId.get(road().road[road().now].words[0])!.hsk_level,
  };
}

it("jumped to 2, then to 4: going back to 2 keeps the first jump", () => {
  const me = learner();
  me.jumpTo(2);
  me.jumpTo(4);
  expect(me.look()).toBe("sssss" + "sssss" + "sssss" + "44444");
  me.resetTo(2);
  expect(me.look()).toBe("sssss" + "22222" + "33333" + "44444");
  expect(me.next()).toBe(2);
});

it("jumped to 4 and did two lessons: going back to 1 or 3 keeps those two done", () => {
  for (const level of [1, 3]) {
    const me = learner();
    me.jumpTo(4);
    const mine = [me.doNext(), me.doNext()];
    me.resetTo(level);
    expect(me.look()).toBe(level === 1 ? "dd" + "11111" + "22222" + "33333" + "444" : "ssssssssss" + "dd" + "33333" + "444");
    expect(me.next()).toBe(level);
    expect(me.road().road.filter((l) => l.lesson && !l.skipped).map((l) => l.id)).toEqual(mine);
  }
});

it("lessons done between two jumps stay done, and one can jump again after going back", () => {
  const me = learner();
  me.jumpTo(2);
  me.doNext();
  me.jumpTo(4);
  expect(me.look()).toBe("sssss" + "d" + "ssss" + "sssss" + "44444");
  me.resetTo(1);
  expect(me.look()).toBe("d" + "11111" + "2222" + "33333" + "44444");
  me.jumpTo(4);
  expect(me.look()).toBe("d" + "sssssssssssssss".slice(1) + "44444");
});

it("only a skipped lesson can be gone back to", () => {
  const me = learner();
  me.jumpTo(2);
  const mine = me.doNext();
  const { road, now } = me.road();
  expect(skippedFrom(road, mine)).toEqual([]);
  expect(skippedFrom(road, road[now].id)).toEqual([]);
  expect(skippedFrom(road, road[3].id)).toEqual(road.slice(3, 5).map((l: RoadLesson) => l.id));
});

import { describe, expect, it } from "vitest";
import type { Member } from "./api.ts";
import type { GameStats, LevelStats, Stats } from "./publicProfile.ts";
import { ranking, type Choice } from "./rank.ts";

const TODAY = "2026-12-23";
const none: LevelStats = { learned: 0, timed: [0, 0, 0], lookalikes: [0, 0, 0] };

function member(name: string, overall: Partial<LevelStats> = {}, more: Partial<Stats> = {}): Member {
  const stats: Stats = {
    streak: 0, longest: 0, lastDay: TODAY, sentences: 0, stories: 0, lessons: 0, perfect: 0, great: 0,
    overall: { ...none, ...overall }, levels: {}, ...more,
  };
  return { name, stats, updated_at: "" };
}
const learned = (name: string, n: number) => member(name, { learned: n });
const timed = (name: string, ...game: GameStats) => member(name, { timed: game });

const show = (members: Member[], choice: Partial<Choice> = {}, viewer = "") => {
  const { rows, mine } = ranking(
    members,
    { measure: "words", speed: false, level: 0, ...choice },
    (m) => m.name === viewer,
    TODAY,
  );
  return { rows: rows.map((r) => `${r.rank} ${r.member.name}`), mine: mine?.rank ?? null };
};

describe("ranking", () => {
  it("goes from most to least, with equal ranks for ties", () => {
    const members = [learned("c", 5), learned("b", 9), learned("a", 9), learned("d", 1)];
    expect(show(members).rows).toEqual(["1 a", "1 b", "3 c", "4 d"]);
  });

  it("leaves out those with nothing", () => {
    expect(show([learned("a", 0), learned("b", 1)], {}, "a")).toEqual({ rows: ["1 b"], mine: null });
    expect(show([]).rows).toEqual([]);
  });

  it("ranks stories and lessons", () => {
    const members = [member("a", {}, { stories: 2, lessons: 5 }), member("b", {}, { stories: 3, lessons: 4 })];
    expect(show(members, { measure: "stories" }).rows).toEqual(["1 b", "2 a"]);
    expect(show(members, { measure: "lessons" }).rows).toEqual(["1 a", "2 b"]);
  });

  it("ends a streak more than two days after the last active day", () => {
    const streak = (name: string, n: number, lastDay: string) => member(name, {}, { streak: n, lastDay });
    const members = [
      streak("stopped", 40, "2026-12-20"),
      streak("never", 5, ""),
      streak("today", 3, TODAY),
      streak("far ahead", 2, "2026-12-24"), // another time zone
      streak("two days", 9, "2026-12-21"),
    ];
    expect(show(members, { measure: "streak" }).rows).toEqual(["1 two days", "2 today", "3 far ahead"]);
  });
});

describe("games", () => {
  it("by score: the faster first among equal scores, no time last", () => {
    const members = [
      timed("old", 50, 0, 0), timed("Timo", 50, 130_000, 0), timed("Shay", 50, 115_000, 0),
      timed("best", 51, 900_000, 0), timed("old 2", 50, 0, 0),
    ];
    expect(show(members, { measure: "timed" }).rows).toEqual(["1 best", "2 Shay", "3 Timo", "4 old", "4 old 2"]);
  });

  it("by speed: the lowest average first, without those who have none", () => {
    const members = [timed("Shay", 100, 240_000, 2400), timed("none", 200, 1, 0), timed("Timo", 10, 21_000, 2100)];
    expect(show(members, { measure: "timed", speed: true }).rows).toEqual(["1 Timo", "2 Shay"]);
  });

  it("keeps the two games apart", () => {
    const members = [member("a", { timed: [5, 1, 1] }), member("b", { lookalikes: [5, 1, 1] })];
    expect(show(members, { measure: "lookalikes" }).rows).toEqual(["1 b"]);
  });

  it("ranks look-alikes by score even when speed was chosen for timed", () => {
    const members = [member("a", { lookalikes: [20, 60_000, 0] }), member("b", { lookalikes: [25, 60_000, 0] })];
    expect(show(members, { measure: "lookalikes", speed: true }).rows).toEqual(["1 b", "2 a"]);
  });
});

describe("HSK levels", () => {
  const at = (name: string, overall: number, levels: Record<string, Partial<LevelStats>>) =>
    member(name, { learned: overall, timed: [80, 1, 1] }, {
      levels: Object.fromEntries(Object.entries(levels).map(([n, s]) => [n, { ...none, ...s }])),
    });
  const members = [
    at("all levels", 1200, { 1: { learned: 900 }, 4: { learned: 300, timed: [20, 1, 1] } }),
    at("only 4", 200, { 4: { learned: 200, timed: [30, 1, 1] } }),
    at("mixed games", 50, { 1: { learned: 50 } }),
  ];

  it("count only that level, whatever else someone did", () => {
    expect(show(members, { level: 4 }).rows).toEqual(["1 all levels", "2 only 4"]);
    expect(show(members, { level: 1 }).rows).toEqual(["1 all levels", "2 mixed games"]);
    expect(show(members, { level: 7 }).rows).toEqual([]);
  });

  it("leave a mixed game out of a level, but not out of the overall ranking", () => {
    expect(show(members, { measure: "timed", level: 4 }).rows).toEqual(["1 only 4", "2 all levels"]);
    expect(show(members, { measure: "timed" }).rows).toHaveLength(3);
  });

  it("don't apply to a streak", () => {
    expect(show([member("a", {}, { streak: 3 })], { measure: "streak", level: 4 }).rows).toEqual(["1 a"]);
  });
});

describe("the viewer", () => {
  // user 1 has the most.
  const crowd = Array.from({ length: 300 }, (_, i) => learned(`user ${i + 1}`, 1000 - i));

  it.each([4, 10])("is in place at %i, and not repeated", (n) => {
    const { rows, mine } = show(crowd, {}, `user ${n}`);
    expect(rows).toHaveLength(10);
    expect(rows[n - 1]).toBe(`${n} user ${n}`);
    expect(mine).toBe(n);
  });

  it.each([11, 256])("is added below the top 10 at %i", (n) => {
    const { rows, mine } = show(crowd, {}, `user ${n}`);
    expect(rows.slice(9)).toEqual(["10 user 10", `${n} user ${n}`]);
    expect(rows).toHaveLength(11);
    expect(mine).toBe(n);
  });

  it("comes first in a tie longer than the list", () => {
    const tie = Array.from({ length: 30 }, (_, i) => learned(`user ${i + 10}`, 500));
    const { rows } = show(tie, {}, "user 35");
    expect(rows).toHaveLength(10);
    expect(rows[0]).toBe("1 user 35");
    expect(rows.every((r) => r.startsWith("1 "))).toBe(true);
  });

  it("needn't be there", () => {
    expect(show(crowd, {}, "nobody")).toMatchObject({ mine: null, rows: { length: 10 } });
  });
});

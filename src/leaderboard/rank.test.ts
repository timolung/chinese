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
    { measure: "words", level: 0, ...choice },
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

  it("keeps the two games apart", () => {
    const members = [member("a", { timed: [5, 1, 1] }), member("b", { lookalikes: [5, 1, 1] })];
    expect(show(members, { measure: "lookalikes" }).rows).toEqual(["1 b"]);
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

  it("take in games with only harder words, by the best of them", () => {
    const players = [
      at("only 7", 0, { 7: { timed: [15, 1, 1] } }),
      at("6 and 7", 0, { 6: { timed: [12, 1, 1] }, 7: { timed: [20, 9, 1] } }),
      at("equal", 0, { 6: { timed: [20, 5, 1] }, 7: { timed: [20, 9, 1] } }),
      at("too easy", 0, { 5: { timed: [50, 1, 1] } }),
    ];
    const timedAt = (level: number) => show(players, { measure: "timed", level }).rows;
    expect(timedAt(6)).toEqual(["1 equal", "2 6 and 7", "3 only 7"]);
    expect(timedAt(5)[0]).toBe("1 too easy");
    expect(timedAt(7)).toEqual(["1 6 and 7", "1 equal", "3 only 7"]);
  });

  it("have every game in 1+, also one saved before levels were", () => {
    const players = [timed("old", 20, 0, 0), at("only 4", 0, { 4: { timed: [80, 1, 1] } })];
    expect(show(players, { measure: "timed", level: 1 }).rows).toEqual(["1 only 4", "2 old"]);
    expect(show(players, { measure: "timed", level: 2 }).rows).toEqual(["1 only 4"]);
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

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Vocab } from "../data/types.ts";
import { isNewHigh, levelOf, recordRow, totalMs, type GameName } from "./scores.ts";

let disk: Map<string, string>;
const words = (...levels: number[]) => levels.map((hsk_level) => ({ hsk_level }) as Vocab);

// Fresh modules over the same disk = a page reload.
async function boot() {
  vi.resetModules();
  const { getProgress } = await import("../data/useProgress.ts");
  const { recordRow, recordAnswer, recordScore, recordSpeed } = await import("./scores.ts");
  const row = (game: GameName, level?: number) => getProgress(recordRow(game, level));
  // The last of these words is answered; all were right, in a second each.
  const answer = (...levels: number[]) =>
    recordAnswer("timed", words(...levels), levels.length, levels.length * 1000);
  return {
    answer,
    play: (...levels: number[]) => levels.forEach((_, i) => answer(...levels.slice(0, i + 1))),
    recordScore,
    recordSpeed,
    best: (game: GameName, level?: number) => row(game, level)?.correct_count,
    times: (game: GameName, level?: number) => JSON.parse(row(game, level)?.data ?? "null"),
  };
}

beforeEach(() => {
  disk = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
    removeItem: (k: string) => void disk.delete(k),
  });
  // Never syncs: timers don't fire.
  vi.stubGlobal("window", { addEventListener() {}, setTimeout: () => 0, clearTimeout() {} });
  disk.set("auth.v1", JSON.stringify({ profile: "timo", url: "u1", password: "p" }));
});

it("keeps the best score of each game, also after a reload", async () => {
  const app = await boot();
  app.recordScore("timed", 0);
  expect(app.best("timed")).toBeUndefined();
  for (const score of [1, 2, 12, 5]) app.recordScore("timed", score);
  app.recordScore("lookalikes", 9);
  expect([app.best("timed"), app.best("lookalikes")]).toEqual([12, 9]);
  const again = await boot();
  again.recordScore("timed", 11);
  expect([again.best("timed"), again.best("lookalikes")]).toEqual([12, 9]);
});

it("starts look-alikes afresh: old scores had no time limit", () => {
  expect([recordRow("timed"), recordRow("timed", 4)]).toEqual(["game:timed", "game:timed:4"]);
  expect(recordRow("lookalikes")).not.toBe("game:lookalikes");
});

it("adds up times to whole milliseconds", () => {
  expect(totalMs([{ ms: 582.7000000029802 }, { ms: 0.1 }])).toBe(583);
});

describe("score record", () => {
  it("takes a higher score however slow, then a faster equal one", async () => {
    const app = await boot();
    app.recordScore("timed", 40, { ms: 70_000 });
    app.recordScore("timed", 41, { ms: 180_000 });
    expect([app.best("timed"), app.times("timed").ms]).toEqual([41, 180_000]);
    app.recordScore("timed", 41, { ms: 181_000 });
    app.recordScore("timed", 40, { ms: 1000 });
    expect([app.best("timed"), app.times("timed").ms]).toEqual([41, 180_000]);
    app.recordScore("timed", 41, { ms: 65_000 });
    expect([app.best("timed"), app.times("timed").ms]).toEqual([41, 65_000]);
  });
  it("adds a time to a score saved before times were kept", async () => {
    const app = await boot();
    app.recordScore("lookalikes", 10);
    app.recordScore("lookalikes", 10, { ms: 45_000 });
    expect([app.best("lookalikes"), app.times("lookalikes").ms]).toEqual([10, 45_000]);
  });
});

describe("speed record", () => {
  it("compares games of any length by time per right answer", async () => {
    const app = await boot();
    app.recordSpeed("timed", { ms: 24_000, right: 10 });
    expect(app.times("timed").avg).toBe(2400);
    app.recordSpeed("timed", { ms: 110_000, right: 50 });
    expect(app.times("timed").avg).toBe(2200);
    app.recordSpeed("timed", { ms: 23_000, right: 10 });
    expect(app.times("timed").avg).toBe(2200);
  });
  it("needs ten right", async () => {
    const app = await boot();
    app.recordSpeed("timed", { ms: 900, right: 9 });
    expect(app.times("timed")).toBeNull();
    app.recordSpeed("timed", { ms: 30_000, right: 10 });
    expect(app.times("timed").avg).toBe(3000);
  });
  it("and score leave each other alone, also after a reload", async () => {
    const app = await boot();
    app.recordScore("timed", 60, { ms: 200_000 });
    app.recordSpeed("timed", { ms: 20_000, right: 10 });
    expect([app.best("timed"), app.times("timed")]).toEqual([60, { ms: 200_000, avg: 2000 }]);
    const again = await boot();
    again.recordScore("timed", 61, { ms: 190_000 });
    expect([again.best("timed"), again.times("timed")]).toEqual([61, { ms: 190_000, avg: 2000 }]);
  });
});

describe("HSK level", () => {
  it("is the lowest one of the words", () => {
    expect(levelOf(words(4, 4, 4))).toBe(4);
    expect(levelOf(words(6, 4))).toBe(4);
    expect(levelOf(words(4, 5, 6, 7))).toBe(4);
    expect(levelOf(words(4, 3))).toBe(3);
    expect(levelOf(words(1, 2, 3, 4))).toBe(1);
    expect(levelOf([])).toBeNull();
  });
  it("is that of the easiest word asked, for the whole game", async () => {
    const app = await boot();
    app.play(6, 7, 6);
    expect([app.best("timed", 6), app.best("timed", 7), app.best("timed")]).toEqual([3, undefined, 3]);
    app.play(6, 6, 7, 6, 1, 6);
    expect([app.best("timed", 1), app.best("timed", 6), app.best("timed")]).toEqual([6, 3, 6]);
    expect(app.times("timed", 6).ms).toBe(3000);
  });
  it("leaves nothing at a harder level it started at", async () => {
    const app = await boot();
    app.play(7, 7, 6, 2, 6);
    expect([7, 6, 2].map((n) => app.best("timed", n) ?? 0)).toEqual([0, 0, 5]);
  });
  it("keeps a better record another device made meanwhile", async () => {
    const app = await boot();
    app.play(6, 6);
    app.recordScore("timed", 40, { ms: 9000, level: 6 }); // as if synced mid-game
    app.answer(6, 6, 1);
    expect([app.best("timed", 6), app.best("timed", 1)]).toEqual([40, 3]);
  });
  it("has records of its own, besides the overall ones", async () => {
    const app = await boot();
    app.recordScore("timed", 30, { ms: 60_000, level: null });
    app.recordScore("timed", 20, { ms: 50_000, level: 4 });
    app.recordSpeed("timed", { ms: 50_000, right: 20, level: 4 });
    expect([app.best("timed"), app.best("timed", 4), app.best("timed", 3)]).toEqual([30, 20, undefined]);
    expect(app.times("timed")).toEqual({ ms: 60_000, avg: 2500 });
    expect(app.times("timed", 4)).toEqual({ ms: 50_000, avg: 2500 });
    app.recordScore("timed", 31, { ms: 90_000, level: 4 });
    expect([app.best("timed"), app.best("timed", 4)]).toEqual([31, 31]);
  });
});

describe("new high score", () => {
  it("needs a score to beat, and more than that", () => {
    expect(isNewHigh(41, 40)).toBe(true);
    expect(isNewHigh(40, 40)).toBe(false);
    expect(isNewHigh(12, 40)).toBe(false);
    expect(isNewHigh(12, 0)).toBe(false);
  });
});

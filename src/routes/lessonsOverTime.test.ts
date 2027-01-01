// Lessons day after day on the real words: is each word new once, and does it come up again after?
import { describe, expect, it } from "vitest";
import type { Progress } from "../data/types.ts";
import { pathLessons } from "../lesson/nextFive.ts";
import { isDue, isUnseen } from "../review/sm2.ts";
import { seeded } from "../sentence-practice/rng.ts";
import { playLesson, vocab, type Step } from "./lessonPlayer.fixture.ts";

describe("over many lessons, one a day", () => {
  const DAYS = 10;
  const rng = seeded(3);
  let progress: Progress = {};
  const days: { ids: string[]; steps: Step[]; after: Progress; now: Date }[] = [];
  for (let day = 0; day < DAYS; day++) {
    const now = new Date(Date.now() + day * 86_400_000);
    const [ids] = pathLessons(vocab, progress, new Set(), 1);
    const played = playLesson(ids, progress, rng, () => (rng() < 0.2 ? "miss" : "correct"), now, { partFour: true });
    progress = played.progress;
    days.push({ ids, steps: played.steps, after: progress, now });
  }

  it("each lesson has five words not met before", () => {
    const all = days.flatMap((d) => d.ids);
    expect(new Set(all).size).toBe(DAYS * 5);
  });

  it("every word is up for review within days, tomorrow if it went badly", () => {
    for (const { ids, steps, after, now } of days)
      for (const id of ids) {
        const inDays = (n: number) => new Date(now.getTime() + n * 86_400_000 + 1000);
        expect(isUnseen(after[id])).toBe(false);
        expect(isDue(after[id], inDays(3))).toBe(true);
        const misses = steps.filter((s) => s.own && s.id === id && s.outcome === "miss" && ["fill", "order", "listen"].includes(s.kind));
        if (misses.length >= 2) expect(isDue(after[id], inDays(1))).toBe(true);
      }
  });

  it("other words mixed in are always from lessons before", () => {
    days.forEach(({ steps }, day) => {
      const before = new Set(days.slice(0, day).flatMap((d) => d.ids));
      const mixed = steps.filter((s) => !s.own);
      if (day > 2) expect(mixed.length).toBeGreaterThan(0);
      for (const s of mixed) expect(before.has(s.id)).toBe(true);
    });
  });
});

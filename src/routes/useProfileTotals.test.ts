import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("localStorage", { getItem: () => null, setItem() {}, removeItem() {} });
  // Never syncs: timers don't fire.
  vi.stubGlobal("window", { addEventListener() {}, setTimeout: () => 0, clearTimeout() {} });
});

it("shows members the same totals as the Profile page", async () => {
  const { updateProgress, batchProgress } = await import("../data/useProgress.ts");
  const { normalizeProgressRow } = await import("../data/normalizeProgressRow.ts");
  const { useVocab } = await import("../data/useVocab.ts");
  const { recordScore, recordSpeed } = await import("../games/scores.ts");
  const { recordActivity } = await import("../data/activity.ts");
  const { localDateKey } = await import("../data/streak.ts");
  const { useProfileTotals } = await import("./useProfileTotals.ts");

  // Every 20th word learned, at every level, and some still being learned.
  const words = useVocab().filter((_, i) => i % 10 === 0);
  batchProgress(() =>
    words.forEach(({ id }, i) =>
      updateProgress(id, () => normalizeProgressRow({ id, status: i % 2 ? "learning" : "learned" })),
    ),
  );
  updateProgress("story:s1", () => normalizeProgressRow({ id: "story:s1", starred: true }));
  recordActivity("sentence");
  recordScore("timed", 12, { ms: 30_000, level: 4 });
  recordSpeed("timed", { right: 12, ms: 30_000, level: 4 });
  recordScore("timed", 40, { ms: 90_000 });

  let result!: ReturnType<typeof useProfileTotals>;
  const Probe = () => ((result = useProfileTotals()), null);
  renderToString(createElement(Probe));
  const { totals, records, activity, stats } = result;

  expect(totals.learned).toBe(Math.ceil(words.length / 2));
  expect(stats.overall.learned).toBe(totals.learned);
  const levels = Object.values(stats.levels);
  expect(levels).toHaveLength(7);
  expect(levels.reduce((n, l) => n + l.learned, 0)).toBe(totals.learned);

  expect(records.timed).toEqual({ score: 40, ms: 90_000, avg: 2500 });
  expect(stats.overall.timed).toEqual([40, 90_000, 2500]);
  expect(stats.levels[4].timed).toEqual([12, 30_000, 2500]);
  expect(stats.levels[3].timed).toEqual([0, 0, 0]);
  expect(stats).toMatchObject({
    streak: activity.current, longest: 1, lastDay: localDateKey(),
    sentences: totals.sentences, stories: 1, lessons: 0, perfect: 0, great: 0,
  });
  expect(stats.sentences).toBe(1);
  // Only totals: no word, lesson or schedule.
  expect(Object.keys(stats).sort()).toEqual([
    "great", "lastDay", "lessons", "levels", "longest", "overall", "perfect", "sentences", "stories", "streak",
  ]);
  expect(JSON.stringify({ ok: true, data: { name: "x".repeat(20), stats } }).length).toBeLessThan(2000);
});

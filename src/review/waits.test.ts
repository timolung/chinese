import { expect, it } from "vitest";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import { buildQueue, countDue, countSection } from "./queries.ts";
import { applyRating, isDone, markLearned } from "./sm2.ts";
import { formatDays, waitsFor } from "./waits.ts";

it("shows the wait each rating really gives", () => {
  const row = applyRating(null, "w", "good", new Date(Date.now() - 3 * 86400000));
  const waits = waitsFor(row, "w", (r) => r);
  for (const r of ["again", "hard", "good", "easy"] as const)
    expect(waits[r]).toBe(formatDays(applyRating(row, "w", r).interval_days));
  expect(waits.good).toBe("8d");
});

it("says done only under a rating that ends the reviews", () => {
  const row = normalizeProgressRow({ id: "w", status: "learned", ease: 2.5, reps: 5, interval_days: 125, due: "2020-01-01T00:00:00Z" });
  expect(waitsFor(row, "w", (r) => r)).toEqual({ again: "1d", hard: "5mo", good: "done", easy: "done" });
  expect(isDone(applyRating(row, "w", "hard"))).toBe(false);
});

it("shows none for a rating that changes nothing", () => {
  expect(waitsFor(null, "w", (r) => (r === "again" ? r : null))).toEqual({
    again: "1d",
    hard: "",
    good: "",
    easy: "",
  });
});

it("formats long waits", () => {
  expect([1, 29, 45, 364, 365, 500].map(formatDays)).toEqual(["1d", "29d", "2mo", "12mo", "1y", "1.4y"]);
});

const ids = Array.from({ length: 200 }, (_, i) => `hsk1-${String(i).padStart(4, "0")}`);

it("spreads words marked known together over a month", () => {
  const days = ids.map((id) => markLearned(null, id).interval_days);
  expect(Math.min(...days)).toBeGreaterThanOrEqual(30);
  expect(Math.max(...days)).toBeLessThanOrEqual(60);
  expect(new Set(days).size).toBeGreaterThan(20);
});

it("shuffles due cards without losing any", () => {
  const vocab = ids.map((id) => ({ id, simplified: id, pinyin: "", english: [], hsk_level: 1 as const }));
  const progress = Object.fromEntries(
    ids.map((id) => [id, normalizeProgressRow({ id, status: "learned", due: "2020-01-01T00:00:00Z" })]),
  );
  const queue = buildQueue(vocab, progress, { kind: "due" });
  expect(queue).not.toEqual(ids);
  expect([...queue].sort()).toEqual(ids);
});

it("still counts a word that is done as learned, and offers it in practice", () => {
  const vocab = [{ id: "w", simplified: "w", pinyin: "", english: [], hsk_level: 1 as const, section: "time" }];
  const progress = { w: normalizeProgressRow({ id: "w", status: "learned", interval_days: 313, due: "2020-01-01T00:00:00Z" }) };
  expect(countDue(vocab, progress).total).toBe(0);
  expect(buildQueue(vocab, progress, { kind: "due" })).toEqual([]);
  expect(countSection(vocab, progress, "time")).toMatchObject({ due: 0, learned: 1 });
  expect(buildQueue(vocab, progress, { kind: "learned" })).toEqual(["w"]);
});

it("offers new words most common first, whatever their section", () => {
  const word = (id: string, hsk_level: 1 | 2, freq_rank: number, section?: string) =>
    ({ id, simplified: id, pinyin: "", english: [], hsk_level, freq_rank, section });
  const vocab = [
    word("rare", 1, 90, "time"), word("common", 1, 5, "time"), word("seen", 1, 1, "food"),
    word("next", 1, 7, "food"), word("later", 2, 2, "time"),
  ];
  const progress = { seen: applyRating(null, "seen", "good") };
  const queue = (limit: number) => buildQueue(vocab, progress, { kind: "new", limit });
  expect(queue(3)).toEqual(["common", "next", "rare"]);
  expect(queue(9)).toEqual(["common", "next", "rare", "later"]);
});

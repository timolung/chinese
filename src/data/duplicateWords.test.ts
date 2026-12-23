import { describe, expect, it } from "vitest";
import raw from "../../data/vocab.json";
import { vocabIdsByText } from "../../scripts/lib/vocab-ids.mjs";
import { collapseRepeats, mergeRepeats } from "./duplicateWords.ts";
import { normalizeProgressRow } from "./normalizeProgressRow.ts";
import type { Progress, ProgressRow, Vocab } from "./types.ts";

const word = (id: string, simplified: string, hsk_level: number) =>
  ({ id, simplified, hsk_level, pinyin: "", english: [] }) as Vocab;
const row = (id: string, over: Partial<ProgressRow> = {}) =>
  normalizeProgressRow({ id, due: "2026-12-01T00:00:00.000Z", ...over });
const sameAs = new Map([["high", "low"], ["higher", "low"]]);
const run = (...rows: ProgressRow[]) => {
  const progress: Progress = Object.fromEntries(rows.map((r) => [r.id, r]));
  for (const r of mergeRepeats(progress, sameAs)) progress[r.id] = r;
  return progress;
};

describe("collapseRepeats", () => {
  it("keeps the lowest level, whatever the order", () => {
    const { vocab, sameAs } = collapseRepeats([
      word("b3", "白", 3), word("x", "花", 2), word("b1", "白", 1),
    ]);
    expect(vocab.map((v) => v.id)).toEqual(["x", "b1"]);
    expect([...sameAs]).toEqual([["b3", "b1"]]);
  });

  it("agrees with the ids the scripts write", () => {
    const { vocab } = collapseRepeats(raw as Vocab[]);
    const ids = vocabIdsByText();
    expect(ids.size).toBe(vocab.length);
    expect(vocab.filter((v) => ids.get(v.simplified) !== v.id)).toEqual([]);
  });
});

describe("mergeRepeats", () => {
  it("moves progress over when the kept word has none", () => {
    const p = run(row("high", { status: "learned", reps: 3, story_seen_count: 4 }));
    expect(p.low).toMatchObject({ id: "low", status: "learned", reps: 3, story_seen_count: 4 });
  });

  it("takes the schedule last reviewed, and adds up the rest", () => {
    const p = run(
      row("low", { status: "learned", interval_days: 30, last_reviewed: "2026-12-20T00:00:00.000Z", review_count: 5, correct_count: 4 }),
      row("high", { starred: true, status: "learning", interval_days: 1, last_reviewed: "2026-12-10T00:00:00.000Z", review_count: 2, correct_count: 1, story_seen_count: 3 }),
      row("higher", { story_seen_count: 2 }),
    );
    expect(p.low).toMatchObject({
      status: "learned", interval_days: 30, starred: true,
      review_count: 7, correct_count: 5, story_seen_count: 5,
    });
  });

  it("does nothing the second time, or with nothing to move", () => {
    const p = run(row("low"), row("high", { status: "learning", review_count: 1, story_seen_count: 1 }));
    expect(mergeRepeats(p, sameAs)).toEqual([]);
    expect(mergeRepeats({ low: row("low", { starred: true }) }, sameAs)).toEqual([]);
  });
});

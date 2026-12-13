// Audit tests for isDue / countDue / starred-due behavior.
// Run with: node --test --experimental-strip-types src/review/queries.due.test.ts

import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { isDue } from "./sm2.ts";
import { countDue } from "./queries.ts";
import { endOfLocalDay } from "./time.ts";

function mkVocab(id: string): Vocab {
  return {
    id,
    simplified: id,
    pinyin: "",
    english: [],
    hsk_level: 1,
  };
}

function mkRow(overrides: Partial<ProgressRow>): ProgressRow {
  return {
    id: "x",
    starred: false,
    status: "new",
    ease: 2.5,
    interval_days: 0,
    reps: 0,
    due: new Date().toISOString(),
    last_reviewed: "",
    review_count: 0,
    correct_count: 0,
    ...overrides,
  };
}

const NOW = new Date("2026-12-12T09:00:00");
const NOW_CLOCK = NOW;
const EOD_CLOCK = endOfLocalDay(NOW);

describe("isDue + countDue", () => {
  it("no progress row is never due", () => {
    assert.equal(isDue(null, NOW_CLOCK), false);
    assert.equal(isDue(null, EOD_CLOCK), false);
  });

  it("status=new with past due is not due", () => {
    const row = mkRow({
      status: "new",
      due: new Date(NOW.getTime() - 86400_000).toISOString(),
    });
    assert.equal(isDue(row, NOW_CLOCK), false);
    assert.equal(isDue(row, EOD_CLOCK), false);
  });

  it("learning + due strictly past is due at both clocks", () => {
    const row = mkRow({
      status: "learning",
      due: new Date(NOW.getTime() - 60_000).toISOString(),
    });
    assert.equal(isDue(row, NOW_CLOCK), true);
    assert.equal(isDue(row, EOD_CLOCK), true);
  });

  it("learning + due equals now is due", () => {
    const row = mkRow({ status: "learning", due: NOW.toISOString() });
    assert.equal(isDue(row, NOW_CLOCK), true);
    assert.equal(isDue(row, EOD_CLOCK), true);
  });

  it("learning + due = later today is NOT due with now-clock, IS due with eod-clock", () => {
    const later = new Date("2026-12-12T18:00:00");
    const row = mkRow({ status: "learning", due: later.toISOString() });
    assert.equal(isDue(row, NOW_CLOCK), false);
    assert.equal(isDue(row, EOD_CLOCK), true);
  });

  it("learned + due at end of today is due with eod-clock, not with now-clock", () => {
    const eod = endOfLocalDay(NOW);
    const row = mkRow({ status: "learned", due: eod.toISOString() });
    assert.equal(isDue(row, NOW_CLOCK), false);
    assert.equal(isDue(row, EOD_CLOCK), true);
  });

  it("learned + due tomorrow 00:30 is NOT due at either clock", () => {
    const tomorrowEarly = new Date("2026-12-13T00:30:00");
    const row = mkRow({ status: "learned", due: tomorrowEarly.toISOString() });
    assert.equal(isDue(row, NOW_CLOCK), false);
    assert.equal(isDue(row, EOD_CLOCK), false);
  });

  it("countDue filters correctly and buckets by status", () => {
    const vocab: Vocab[] = [
      mkVocab("a"),
      mkVocab("b"),
      mkVocab("c"),
      mkVocab("d"),
    ];
    const progress: Record<string, ProgressRow> = {
      a: mkRow({
        id: "a",
        status: "learning",
        due: new Date(NOW.getTime() - 60_000).toISOString(),
      }),
      b: mkRow({
        id: "b",
        status: "learned",
        due: new Date("2026-12-12T18:00:00").toISOString(),
      }),
      c: mkRow({
        id: "c",
        status: "learning",
        due: new Date("2026-12-13T00:30:00").toISOString(),
      }),
      d: mkRow({
        id: "d",
        status: "new",
        due: new Date(NOW.getTime() - 60_000).toISOString(),
      }),
    };

    const now = countDue(vocab, progress, NOW_CLOCK);
    assert.equal(now.total, 1);
    assert.equal(now.byStatus.learning, 1);
    assert.equal(now.byStatus.learned, 0);

    const eod = countDue(vocab, progress, EOD_CLOCK);
    assert.equal(eod.total, 2);
    assert.equal(eod.byStatus.learning, 1);
    assert.equal(eod.byStatus.learned, 1);
  });
});

describe("starred-due (as used in Review.tsx)", () => {
  // Mirror Review.tsx's starredDueCount: progress.starred + isDue(p).
  function countStarredDue(
    vocab: Vocab[],
    progress: Record<string, ProgressRow>,
    clock: Date,
  ): number {
    return vocab.filter((v) => {
      const p = progress[v.id];
      if (!p?.starred) return false;
      return isDue(p, clock);
    }).length;
  }

  it("starred + status=new is NOT counted", () => {
    const vocab = [mkVocab("a")];
    const progress = {
      a: mkRow({
        id: "a",
        starred: true,
        status: "new",
        due: new Date(NOW.getTime() - 60_000).toISOString(),
      }),
    };
    assert.equal(countStarredDue(vocab, progress, NOW_CLOCK), 0);
    assert.equal(countStarredDue(vocab, progress, EOD_CLOCK), 0);
  });

  it("starred + due later today is counted only at eod-clock", () => {
    const vocab = [mkVocab("a")];
    const progress = {
      a: mkRow({
        id: "a",
        starred: true,
        status: "learning",
        due: new Date("2026-12-12T18:00:00").toISOString(),
      }),
    };
    assert.equal(countStarredDue(vocab, progress, NOW_CLOCK), 0);
    assert.equal(countStarredDue(vocab, progress, EOD_CLOCK), 1);
  });

  it("due but not starred is not counted", () => {
    const vocab = [mkVocab("a")];
    const progress = {
      a: mkRow({
        id: "a",
        starred: false,
        status: "learning",
        due: new Date(NOW.getTime() - 60_000).toISOString(),
      }),
    };
    assert.equal(countStarredDue(vocab, progress, NOW_CLOCK), 0);
    assert.equal(countStarredDue(vocab, progress, EOD_CLOCK), 0);
  });

  it("starred AND due earlier today is counted at both clocks", () => {
    const vocab = [mkVocab("a")];
    const progress = {
      a: mkRow({
        id: "a",
        starred: true,
        status: "learning",
        due: new Date(NOW.getTime() - 60_000).toISOString(),
      }),
    };
    assert.equal(countStarredDue(vocab, progress, NOW_CLOCK), 1);
    assert.equal(countStarredDue(vocab, progress, EOD_CLOCK), 1);
  });
});

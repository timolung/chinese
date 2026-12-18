// Tests for first-time reading-exposure counter.
// Run with: node --test --experimental-strip-types src/stories/useStorySeenCounter.test.ts

import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import {
  incrementCountersForStory,
  uniqueWordsInStory,
  keyForWord,
  __test__,
} from "./useStorySeenCounter.ts";
import type { ProgressRow, Vocab } from "../data/types.ts";
import type { Story } from "./types.ts";

function mkVocab(id: string, simplified: string): Vocab {
  return { id, simplified, pinyin: "", english: [], hsk_level: 1 };
}

function mkStory(overrides: Partial<Story>): Story {
  return {
    id: "s1",
    title_zh: "你好",
    title_en: null,
    book_id: "b1",
    book_title_zh: "",
    book_title_en: null,
    hsk_level: 1,
    section: "",
    source: "graded-readers",
    source_ref: "",
    word_count: 0,
    out_of_level_pct: 0,
    paragraphs_raw: ["你好世界"],
    title_raw: "你好",
    ...overrides,
  };
}

function captureUpdates(): {
  update: Parameters<typeof incrementCountersForStory>[0]["update"];
  calls: Array<{ id: string; row: ProgressRow }>;
} {
  const calls: Array<{ id: string; row: ProgressRow }> = [];
  const update = ((id, fn) => {
    const prev = calls.find((c) => c.id === id)?.row ?? null;
    const row = fn(prev);
    calls.push({ id, row });
    return row;
  }) as Parameters<typeof incrementCountersForStory>[0]["update"];
  return { update, calls };
}

describe("uniqueWordsInStory", () => {
  it("segments title + paragraphs and dedupes", () => {
    const dict = {
      has: (w: string) => new Set(["你好", "世界"]).has(w),
      maxLen: 2,
    };
    const story = mkStory({
      title_raw: "你好",
      paragraphs_raw: ["你好世界", "世界"],
    });
    const words = uniqueWordsInStory(story, dict).sort();
    assert.deepEqual(words, ["世界", "你好"]);
  });
});

describe("keyForWord", () => {
  it("returns vocab id when the word is a known headword", () => {
    const vocab = new Map([["你好", mkVocab("v-1", "你好")]]);
    assert.equal(keyForWord("你好", vocab), "v-1");
  });

  it("falls back to the raw hanzi string for CEDICT-only words", () => {
    const vocab = new Map<string, Vocab>();
    assert.equal(keyForWord("世界", vocab), "世界");
  });
});

describe("incrementCountersForStory: first-time semantics", () => {
  it("increments every unique word's counter on the first call", () => {
    const { update, calls } = captureUpdates();
    const vocab = new Map([["你好", mkVocab("v-1", "你好")]]);
    const counted = new Set<string>();
    const result = incrementCountersForStory({
      storyId: "s1",
      words: ["你好", "世界"],
      vocabByHeadword: vocab,
      update,
      countedSet: counted,
      now: new Date("2026-12-17T00:00:00.000Z"),
    });
    assert.equal(result.alreadyCounted, false);
    assert.deepEqual(result.incrementedKeys, ["v-1", "世界"]);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].id, "v-1");
    assert.equal(calls[0].row.story_seen_count, 1);
    assert.equal(
      calls[0].row.story_last_seen,
      "2026-12-17T00:00:00.000Z",
    );
    assert.equal(calls[1].id, "世界");
    assert.equal(calls[1].row.story_seen_count, 1);
    assert.equal(counted.has("s1"), true);
  });

  it("no-ops the second time for the same story", () => {
    const { update, calls } = captureUpdates();
    const counted = new Set<string>();
    const vocab = new Map<string, Vocab>();
    incrementCountersForStory({
      storyId: "s1",
      words: ["你好"],
      vocabByHeadword: vocab,
      update,
      countedSet: counted,
    });
    const before = calls.length;
    const result = incrementCountersForStory({
      storyId: "s1",
      words: ["你好"],
      vocabByHeadword: vocab,
      update,
      countedSet: counted,
    });
    assert.equal(result.alreadyCounted, true);
    assert.equal(result.incrementedKeys.length, 0);
    assert.equal(calls.length, before);
  });

  it("bumps an existing count instead of resetting to 1", () => {
    const { bumpRow } = __test__;
    const prev: ProgressRow = {
      id: "v-1",
      starred: false,
      status: "learning",
      ease: 2.5,
      interval_days: 1,
      reps: 1,
      due: "2026-12-16T00:00:00.000Z",
      last_reviewed: "2026-12-15T00:00:00.000Z",
      review_count: 1,
      correct_count: 1,
      story_seen_count: 4,
      story_last_seen: "2026-12-10T00:00:00.000Z",
    };
    const next = bumpRow(prev, "v-1", "2026-12-17T00:00:00.000Z");
    assert.equal(next.story_seen_count, 5);
    assert.equal(next.story_last_seen, "2026-12-17T00:00:00.000Z");
    // Preserves SRS fields
    assert.equal(next.status, "learning");
    assert.equal(next.reps, 1);
  });
});

describe("incrementCountersForStory: read on another device", () => {
  it("skips counting and records the story as counted", () => {
    const { update, calls } = captureUpdates();
    const counted = new Set<string>();
    const result = incrementCountersForStory({
      storyId: "s9",
      words: ["你好"],
      vocabByHeadword: new Map(),
      update,
      countedSet: counted,
      readBeforeElsewhere: true,
    });
    assert.equal(result.alreadyCounted, true);
    assert.equal(calls.length, 0);
    assert.ok(counted.has("s9"));
  });
});

// Bucket derivation tests.
// Run with: node --test --experimental-strip-types src/stories/summaryBuckets.test.ts

import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import {
  countBuckets,
  deriveSummaryWords,
  FAMILIAR_THRESHOLD,
} from "./summaryBuckets.ts";
import type { Progress, ProgressRow, Vocab } from "../data/types.ts";

function mkVocab(id: string, simplified: string): Vocab {
  return {
    id,
    simplified,
    pinyin: `pinyin-${simplified}`,
    english: [`gloss-${simplified}`],
    hsk_level: 1,
  };
}

function mkRow(id: string, overrides: Partial<ProgressRow>): ProgressRow {
  return {
    id,
    starred: false,
    status: "new",
    ease: 2.5,
    interval_days: 0,
    reps: 0,
    due: "2026-12-17T00:00:00.000Z",
    last_reviewed: "",
    review_count: 0,
    correct_count: 0,
    ...overrides,
  };
}

describe("deriveSummaryWords", () => {
  const vocab = new Map([
    ["学", mkVocab("v-xue", "学")],
    ["习", mkVocab("v-xi", "习")],
    ["你好", mkVocab("v-nihao", "你好")],
  ]);
  const cedict = () => ({ pinyin: "pinyin-cedict", english: ["cedict-gloss"] });

  it("buckets a known word (status=learned) regardless of seen count", () => {
    const progress: Progress = {
      "v-xue": mkRow("v-xue", { status: "learned", story_seen_count: 2 }),
    };
    const words = deriveSummaryWords({
      surfaces: ["学"],
      vocabByHeadword: vocab,
      progress,
      cedictLookup: () => null,
    });
    assert.equal(words[0].bucket, "known");
    assert.equal(words[0].status, "learned");
  });

  it("buckets as familiar when seen >= FAMILIAR_THRESHOLD and not learned", () => {
    const progress: Progress = {
      "v-xue": mkRow("v-xue", {
        status: "learning",
        story_seen_count: FAMILIAR_THRESHOLD,
      }),
    };
    const words = deriveSummaryWords({
      surfaces: ["学"],
      vocabByHeadword: vocab,
      progress,
      cedictLookup: () => null,
    });
    assert.equal(words[0].bucket, "familiar");
    assert.equal(words[0].seenCount, FAMILIAR_THRESHOLD);
  });

  it("buckets as new when seen between 1 and threshold-1", () => {
    const progress: Progress = {
      "v-xi": mkRow("v-xi", { story_seen_count: 3 }),
    };
    const words = deriveSummaryWords({
      surfaces: ["习"],
      vocabByHeadword: vocab,
      progress,
      cedictLookup: () => null,
    });
    assert.equal(words[0].bucket, "new");
    assert.equal(words[0].seenCount, 3);
  });

  it("buckets as unknown when there's no progress row", () => {
    const words = deriveSummaryWords({
      surfaces: ["你好"],
      vocabByHeadword: vocab,
      progress: {},
      cedictLookup: () => null,
    });
    assert.equal(words[0].bucket, "unknown");
    assert.equal(words[0].seenCount, 0);
    assert.equal(words[0].status, null);
  });

  it("resolves pinyin + english from vocab headword", () => {
    const words = deriveSummaryWords({
      surfaces: ["学"],
      vocabByHeadword: vocab,
      progress: {},
      cedictLookup: () => null,
    });
    assert.equal(words[0].pinyin, "pinyin-学");
    assert.deepEqual(words[0].english, ["gloss-学"]);
  });

  it("resolves pinyin + english from CEDICT when the word is not vocab", () => {
    const words = deriveSummaryWords({
      surfaces: ["奇怪"],
      vocabByHeadword: vocab,
      progress: {},
      cedictLookup: cedict,
    });
    assert.equal(words[0].pinyin, "pinyin-cedict");
    assert.deepEqual(words[0].english, ["cedict-gloss"]);
    assert.equal(words[0].key, "奇怪"); // falls back to the hanzi
  });
});

describe("countBuckets", () => {
  it("tallies each bucket", () => {
    const words = [
      { bucket: "known" as const },
      { bucket: "known" as const },
      { bucket: "familiar" as const },
      { bucket: "new" as const },
      { bucket: "new" as const },
      { bucket: "new" as const },
      { bucket: "unknown" as const },
    ] as unknown as Parameters<typeof countBuckets>[0];
    const counts = countBuckets(words);
    assert.equal(counts.known, 2);
    assert.equal(counts.familiar, 1);
    assert.equal(counts.new, 3);
    assert.equal(counts.unknown, 1);
  });
});

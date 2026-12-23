import { describe, expect, it } from "vitest";
import type { Vocab } from "../data/types.ts";
import type { Sentence } from "../sentences/types.ts";
import { makeItem, type BuildCtx } from "./buildItems.ts";
import { seeded } from "./rng.ts";

const V = (id: string, simplified: string): Vocab => ({
  id,
  simplified,
  pinyin: "",
  english: [simplified],
  hsk_level: 1,
});
const S = (id: string, tok: string[]): Sentence => ({
  id,
  zh: tok.join(""),
  py: "",
  en: "",
  lvl: 1,
  tok,
  g: [],
});

const vocab = [V("a", "我"), V("b", "很"), V("c", "高兴"), V("d", "认识"), V("e", "你")];
const one = S("one", ["我", "认识"]); // 1 unknown
const three = S("three", ["我", "很", "高兴", "认识"]); // 3 unknown

function ctx(sentences: Sentence[]): BuildCtx {
  return {
    corpus: {
      byWord: new Map([["认识", sentences]]),
      byId: new Map(sentences.map((s) => [s.id, s])),
    },
    vocab,
    vocabById: new Map(vocab.map((v) => [v.id, v])),
    vocabByHeadword: new Map(vocab.map((v) => [v.simplified, v])),
    progress: {},
    rng: seeded(1),
  };
}

describe("raising the unfamiliar-word limit", () => {
  it("returns a sentence the default limit rejects", () => {
    expect(makeItem(ctx([three]), "d", ["translate"], 1)).toBeNull();
    expect(
      makeItem(ctx([three]), "d", ["translate"], 1, undefined, Infinity)?.sentenceId,
    ).toBe("three");
  });

  it("still prefers the fewest unfamiliar words", () => {
    for (let seed = 1; seed < 20; seed++) {
      const c = { ...ctx([three, one]), rng: seeded(seed) };
      expect(
        makeItem(c, "d", ["translate"], 1, undefined, Infinity)?.sentenceId,
      ).toBe("one");
    }
  });
});

import { expect, it } from "vitest";
import type { ProgressRow, Vocab } from "../data/types.ts";
import type { BuildCtx } from "./buildItems.ts";
import { buildDeck, deckWordIds } from "./deck.ts";
import { seeded } from "./rng.ts";
import type { WordFilter } from "./types.ts";

// 30 words of HSK 1, then 5 of HSK 5, food and drinks in turn, each with a sentence.
const vocab = Array.from({ length: 35 }, (_, i): Vocab => ({
  id: `w${i}`,
  simplified: String.fromCharCode(0x4e00 + i),
  pinyin: "",
  english: [`w${i}`],
  hsk_level: i < 30 ? 1 : 5,
  section: i % 2 ? "food" : "drinks",
}));
const sentences = vocab.map(({ id, simplified: zh }) => ({ id: `s-${id}`, zh, py: "", en: id, lvl: 1, tok: [zh], g: [] }));
const ctx: BuildCtx = {
  corpus: {
    byWord: new Map(sentences.map((s) => [s.zh, [s]])),
    byId: new Map(sentences.map((s) => [s.id, s])),
  },
  vocab,
  vocabById: new Map(vocab.map((v) => [v.id, v])),
  vocabByHeadword: new Map(vocab.map((v) => [v.simplified, v])),
  progress: Object.fromEntries([1, 2, 31, 32].map((i) => [`w${i}`, { id: `w${i}`, status: "learned" } as ProgressRow])),
  rng: seeded(1),
};
const learned = { kind: "learned" } as const;

it("section and level narrow the learned words together", () => {
  const ids = (filter?: WordFilter) => deckWordIds(ctx, learned, "translate", filter).sort();
  expect(ids()).toEqual(["w1", "w2", "w31", "w32"]);
  expect(ids({ section: "drinks" })).toEqual(["w2", "w32"]);
  expect(ids({ levels: [5] })).toEqual(["w31", "w32"]);
  expect(ids({ section: "drinks", levels: [5] })).toEqual(["w32"]);
});

it("no section and no levels means every word", () => {
  expect(deckWordIds(ctx, { kind: "all" }, "translate", { section: "", levels: [] })).toHaveLength(35);
});

it("a round keeps to the filter", () => {
  const items = buildDeck(ctx, { mode: { kind: "all" }, type: "translate", filter: { levels: [5] } }, 10);
  expect(items.map((i) => i.wordId).sort()).toEqual(["w30", "w31", "w32", "w33", "w34"]);
});

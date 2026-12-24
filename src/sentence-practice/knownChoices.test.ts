// On the real vocabulary and sentences: the answer must not be the only
// familiar word on offer.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { markLearned } from "../review/sm2.ts";
import type { Sentence } from "../sentences/types.ts";
import { makeItem, type BuildCtx } from "./buildItems.ts";
import { seeded } from "./rng.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}`, "utf8"));
const rawVocab = read("vocab.json");
const vocab: Vocab[] = Array.isArray(rawVocab) ? rawVocab : rawVocab.vocab;
const rawCorpus = read("sentence-corpus.json");
const sentences: Sentence[] = Array.isArray(rawCorpus) ? rawCorpus : rawCorpus.sentences;
const byWord = new Map<string, Sentence[]>();
for (const s of sentences)
  for (const t of new Set(s.tok)) byWord.set(t, [...(byWord.get(t) ?? []), s]);
const met = vocab.slice(0, 300);
const metWords = new Set(met.map((v) => v.simplified));
const progress: Record<string, ProgressRow> = {};
for (const v of met) progress[v.id] = markLearned(null, v.id);
const ctx: BuildCtx = {
  corpus: { byWord, byId: new Map(sentences.map((s) => [s.id, s])) },
  vocab,
  vocabById: new Map(vocab.map((v) => [v.id, v])),
  vocabByHeadword: new Map(vocab.map((v) => [v.simplified, v])),
  progress,
  rng: seeded(3),
};

it("nearly always offers a familiar wrong answer", () => {
  const share = (type: "fill" | "order") => {
    const wrong = met.flatMap((v) => {
      const item = makeItem(ctx, v.id, [type], 1);
      if (!item) return [];
      const { tok } = ctx.corpus.byId.get(item.sentenceId)!;
      const offered = item.choices ?? item.tiles!.map((t) => t.text);
      return [offered.filter((c) => !tok.includes(c))];
    });
    return wrong.filter((w) => w.some((c) => metWords.has(c))).length / wrong.length;
  };
  const [fill, order] = [share("fill"), share("order")];
  expect(fill).toBeGreaterThan(0.9);
  expect(order).toBeGreaterThan(0.9);
}, 60_000);

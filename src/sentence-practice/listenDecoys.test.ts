import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { Vocab } from "../data/types.ts";
import type { Sentence } from "../sentences/types.ts";
import { listenDecoys } from "./listenDecoys.ts";
import { seeded } from "./rng.ts";

const vocab: Vocab[] = JSON.parse(readFileSync("data/vocab.json", "utf8"));
const vocabByHeadword = new Map(vocab.map((v) => [v.simplified, v]));
const decoysFor = (tok: string[], word: string, decoys: string[], met: string[]) =>
  listenDecoys({
    decoys,
    sentence: { id: "x", zh: tok.join(""), py: "", en: "", lvl: 1, tok, g: [] } as Sentence,
    target: vocabByHeadword.get(word)!,
    vocab: met.map((w) => vocabByHeadword.get(w)!),
    vocabByHeadword,
    rng: seeded(1),
  });

it("one wrong tile sounds like the word, if the learner has met one that does", () => {
  const shop = ["药店", "卖", "药品"];
  expect(decoysFor(shop, "卖", ["读", "学校"], ["买", "学校"])).toEqual(["读", "买"]);
  expect(decoysFor(shop, "卖", ["读", "学校"], ["学校"])).toEqual(["读", "学校"]);
});

it("no wrong tile that can't be told apart by ear", () => {
  const tok = ["他", "宣布", "比赛", "开始"];
  expect(decoysFor(tok, "宣布", ["她", "比较"], ["她", "它"])).toEqual(["比较"]);
  expect(decoysFor(tok, "他", ["比较", "高"], ["她", "它"])).toEqual(["比较", "高"]);
});

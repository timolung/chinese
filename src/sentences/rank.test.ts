import { describe, expect, it } from "vitest";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { rankSentences } from "./rank.ts";
import type { Sentence } from "./types.ts";

const s = (id: string, tok: string[], lvl = 1): Sentence => ({
  id,
  zh: tok.join("") + "。",
  py: "",
  en: "",
  lvl,
  tok,
  g: [],
});
const vocab = new Map<string, Vocab>(
  ["我", "认识", "你", "他", "高兴"].map((w, i) => [
    w,
    { id: `v${i}`, simplified: w, pinyin: "", english: [], hsk_level: 1 },
  ]),
);
const row = (status: ProgressRow["status"]) => ({ status }) as ProgressRow;
const progress = { v0: row("learned"), v2: row("learning"), v3: row("new") };

describe("rankSentences", () => {
  it("orders by unknown words, excluding the target", () => {
    const r = rankSentences(
      [s("b", ["他", "认识", "高兴"]), s("a", ["我", "认识", "你"])],
      "认识",
      progress,
      vocab,
    );
    expect(r.map((x) => [x.sentence.id, x.unknown])).toEqual([
      ["a", 0],
      ["b", 2],
    ]);
  });

  it("breaks ties by level then length", () => {
    const r = rankSentences(
      [s("long", ["我", "我", "我"], 1), s("hi", ["我"], 2), s("short", ["我"], 1)],
      null,
      progress,
      vocab,
    );
    expect(r.map((x) => x.sentence.id)).toEqual(["short", "long", "hi"]);
  });

  it("puts recorded sentences first among equally easy ones", () => {
    const r = rankSentences([s("tat-1", ["我"]), s("a", ["我", "我"], 2)], null, progress, vocab);
    expect(r.map((x) => x.sentence.id)).toEqual(["a", "tat-1"]);
  });
});

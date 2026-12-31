import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Vocab } from "../data/types.ts";
import type { Item } from "../sentence-practice/types.ts";
import type { Sentence } from "../sentences/types.ts";
import { alike, answered, dueOn, KEEP, mixUpsIn, noted, pairId, type Pair } from "./pairs.ts";

const vocab: Vocab[] = JSON.parse(readFileSync("data/vocab.json", "utf8"));
const words = new Map(vocab.map((v) => [v.simplified, v]));
const pair = (a: string, b: string) => ({ w: a, a, b });

describe("what counts as a mix-up", () => {
  it("looks or sounds alike, not just wrong", () => {
    expect(alike("己", "已", words)).toBe(true); // looks
    expect(alike("断", "短", words)).toBe(true); // sound
    expect(alike("成立", "城里", words)).toBe(true);
    expect(alike("训练", "熟练", words)).toBe(true);
    expect(alike("生词", "产生", words)).toBe(false);
    expect(alike("断", "他", words)).toBe(false);
    expect(alike("断", "断", words)).toBe(false);
  });

  it("each blank of a fill-in, and a wrong tile only in place of the word itself", () => {
    const sentence = { id: "x", zh: "线断了", tok: ["线", "断", "了"] } as Sentence;
    const item = (rest: Partial<Item>) => ({ wordId: "", word: "断", sentenceId: "x", attempt: 1, ...rest }) as Item;
    const fill = item({ type: "fill", blanks: [0, 1] });
    expect(mixUpsIn(fill, sentence, "线|短", words)).toEqual([pair("断", "短")]);
    expect(mixUpsIn(fill, sentence, "线|他", words)).toEqual([]);
    expect(mixUpsIn(item({ type: "listen" }), sentence, "短|他", words)).toEqual([pair("断", "短")]);
    expect(mixUpsIn(item({ type: "listen" }), sentence, undefined, words)).toEqual([]);
  });
});

describe("when a pair comes back", () => {
  const start = noted([], [pair("己", "已")], "2026-12-30");
  const say = (pairs: Pair[], right: boolean, day: string) => answered(pairs, pairs[0], right, day);

  it("from the next day, once a day", () => {
    expect(dueOn(start, "2026-12-30")).toEqual([]);
    expect(dueOn(start, "2026-12-31")).toHaveLength(1);
    expect(dueOn(say(start, true, "2026-12-31"), "2026-12-31")).toEqual([]);
  });

  it("until it was right on three days, a miss starting the count again", () => {
    const two = say(say(start, true, "2026-12-31"), true, "2027-01-01");
    expect(two[0].n).toBe(2);
    expect(say(two, true, "2027-01-02")).toEqual([]);
    expect(say(two, false, "2027-01-02")).toMatchObject([{ n: 0, on: "2027-01-02" }]);
  });

  it("mixing it up the other way round is the same pair, from the start", () => {
    const again = noted(say(start, true, "2026-12-31"), [pair("已", "己")], "2027-01-01");
    expect(again).toEqual([{ ...pair("已", "己"), n: 0, on: "2027-01-01" }]);
  });

  it("only the latest are kept", () => {
    let pairs = start;
    for (let i = 0; i < KEEP; i++) pairs = noted(pairs, [pair(`a${i}`, `b${i}`)], "2026-12-31");
    expect(pairs).toHaveLength(KEEP);
    expect(pairs.map(pairId)).not.toContain(pairId(start[0]));
  });
});

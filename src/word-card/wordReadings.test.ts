import { describe, expect, it } from "vitest";
import readings from "../../data/word-readings.json";
import vocab from "../../data/vocab.json";
import { scoreQuery } from "../library/search.ts";
import type { Vocab } from "../data/types.ts";
import type { WordReading } from "./useWordReadings.ts";

const all = readings as Record<string, WordReading[]>;
const words = new Map((vocab as Vocab[]).map((v) => [v.simplified, v]));

describe("word-readings.json", () => {
  it("only holds words of ours, with readings the card doesn't already have", () => {
    for (const [word, others] of Object.entries(all)) {
      const own = words.get(word)?.pinyin;
      expect(own, word).toBeTruthy();
      const pinyins = [own, ...others.map((r) => r.pinyin)];
      expect(new Set(pinyins).size, word).toBe(pinyins.length);
      for (const r of others) expect(r.english.length, word).toBeGreaterThan(0);
    }
  });

  it("keeps 长 zhǎng apart from cháng", () => {
    const v = words.get("长")!;
    expect(scoreQuery(v, "grow")).toBe(0);
    expect(scoreQuery({ ...v, ...all["长"][0] }, "grow")).toBeGreaterThan(0);
  });
});

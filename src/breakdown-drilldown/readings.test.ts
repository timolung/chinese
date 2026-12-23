import { describe, expect, it } from "vitest";
import data from "../../data/char-readings.json";
import { readingsIn, type CharReading } from "./readings.ts";

const all = data as Record<string, CharReading[]>;

describe("readingsIn", () => {
  it("uses the reading of the word it was opened from", () => {
    const { here, others } = readingsIn(all["行"], "银行", true);
    expect(here?.pinyin).toBe("háng");
    expect(here?.english[0]).toMatch(/row|line/);
    expect(others.map((o) => o.pinyin)).toEqual(["xíng"]);
  });

  it("keeps the usual reading elsewhere and mentions the other", () => {
    const { here, others } = readingsIn(all["行"], "进行", true);
    expect(here).toBeNull();
    expect(others).toEqual([{ pinyin: "háng", word: "银行" }]);
  });

  it("falls back to the usual reading for a word it doesn't know", () => {
    expect(readingsIn(all["行"], "行行行", true).here).toBeNull();
  });

  it("mentions a reading with no example only if it is a word by itself", () => {
    const readings = [
      { pinyin: "guān", english: [], words: [] },
      { pinyin: "guàn", english: ["to be first"], words: ["冠军"] },
    ];
    expect(readingsIn(readings, "冠军", false).others).toEqual([]);
    expect(readingsIn(readings, "冠军", true).others).toEqual([
      { pinyin: "guān", word: null },
    ]);
  });

  it("says nothing for a character with one reading", () => {
    expect(all["冬"]).toBeUndefined();
    expect(readingsIn(all["冬"], "冬天", false)).toEqual({ here: null, others: [] });
  });
});

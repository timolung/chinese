import { describe, expect, it } from "vitest";
import vocab from "../../data/vocab.json";
import { bare, splitSyllables, toneOf, withTone } from "./pinyin.ts";

describe("pinyin", () => {
  it("strips and reads tones, keeping ü", () => {
    expect(bare("Zhàn")).toBe("zhan");
    expect(bare("lǜ")).toBe("lü");
    expect(toneOf("shí")).toBe(2);
    expect(toneOf("de")).toBe(5);
  });
  it("puts the mark where pinyin does", () => {
    expect(withTone("hao", 3)).toBe("hǎo");
    expect(withTone("dou", 1)).toBe("dōu");
    expect(withTone("gui", 4)).toBe("guì");
    expect(withTone("lü", 4)).toBe("lǜ");
    expect(withTone("shi", 5)).toBe("shi");
  });
  it("splits a word into one syllable per character", () => {
    expect(splitSyllables("bàba", 2)).toEqual(["bà", "ba"]);
    expect(splitSyllables("rènshi", 2)).toEqual(["rèn", "shi"]);
    expect(splitSyllables("Xī'ān", 2)).toEqual(["Xī", "ān"]);
    expect(splitSyllables("xiān", 1)).toEqual(["xiān"]);
    expect(splitSyllables("yìdiǎnr", 3)).toEqual(["yì", "diǎn", "r"]);
  });
  it("splits nearly every word in the list", () => {
    const words = vocab as { simplified: string; pinyin: string }[];
    const han = words.filter((w) => /^\p{Script=Han}+$/u.test(w.simplified));
    const failed = han.filter((w) => !splitSyllables(w.pinyin, [...w.simplified].length));
    expect(failed.length / han.length).toBe(0);
  });
});

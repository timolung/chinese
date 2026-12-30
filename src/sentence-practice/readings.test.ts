import { describe, expect, it } from "vitest";
import type { Sentence } from "../sentences/types.ts";
import { ofOneReading, readingIn } from "./readings.ts";
import { seeded } from "./rng.ts";

const s = (id: string, zh: string, py: string, tok: string[]): Sentence => ({ id, zh, py, tok, en: "", lvl: 1, g: [] });
const long = (id: string) => s(id, "路，很长。", "lù hěn cháng", ["路", "很", "长"]);
const grow = (id: string) => s(id, "他长大了。", "tā zhǎng dà le", ["他", "长", "大", "了"]);

describe("readingIn", () => {
  it("finds the word's syllables, past punctuation", () => {
    expect(readingIn(long("a"), "长")).toBe("cháng");
    expect(readingIn(grow("a"), "长")).toBe("zhǎng");
    expect(readingIn(s("a", "我的朋友", "wǒ de péng you", ["我", "的", "朋友"]), "朋友")).toBe("péngyou");
  });
  it("is null where the pinyin doesn't line up or the word isn't there", () => {
    expect(readingIn(s("a", "三T恤很长", "sān hěn cháng", ["三", "恤", "很", "长"]), "长")).toBeNull();
    expect(readingIn(long("a"), "大")).toBeNull();
  });
});

describe("ofOneReading", () => {
  const many = <T,>(n: number, make: (id: string) => T, name: string) => Array.from({ length: n }, (_, i) => make(name + i));
  const shareOf = (all: Sentence[], reading: string, unknown = (_: Sentence) => 0) => {
    const rng = seeded(3);
    const ranked = all.map((sentence) => ({ sentence, unknown: unknown(sentence) })).sort((a, b) => a.unknown - b.unknown);
    const picks = Array.from({ length: 600 }, () => ofOneReading(ranked, all, "长", "cháng", rng));
    return picks.filter((p) => p.length < all.length && p.every((r) => readingIn(r.sentence, "长") === reading)).length / 600;
  };

  it("asks for a rare reading as rarely as it is used", () => {
    expect(shareOf([...many(18, long, "l"), ...many(2, grow, "g")], "zhǎng")).toBeCloseTo(0.1, 1);
  });
  it("asks for the reading on the card two times in three, even if it is the rarer one", () => {
    expect(shareOf([...many(2, long, "l"), ...many(18, grow, "g")], "cháng")).toBeCloseTo(0.67, 1);
  });
  it("leaves the choice open when that reading has only much harder sentences", () => {
    const all = [...many(5, long, "l"), ...many(5, grow, "g")];
    expect(shareOf(all, "cháng", (x) => (x.id[0] === "l" ? 3 : 0))).toBe(0);
  });
  it("changes nothing for a word with one reading", () => {
    const all = many(4, long, "l");
    const ranked = all.map((sentence) => ({ sentence, unknown: 0 }));
    expect(ofOneReading(ranked, all, "长", "cháng", seeded(1))).toBe(ranked);
  });
});

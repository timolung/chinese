import { describe, expect, it } from "vitest";
import { segmentSentence } from "./segments.ts";

describe("segmentSentence", () => {
  it("interleaves tokens and punctuation", () => {
    const segs = segmentSentence({
      id: "x",
      zh: "你好，很高兴认识你。",
      py: "",
      en: "",
      lvl: 1,
      tok: ["你", "好", "很", "高兴", "认识", "你"],
      g: [],
    });
    expect(segs.map((s) => `${s.kind[0]}:${s.text}`)).toEqual([
      "t:你", "t:好", "p:，", "t:很", "t:高兴", "t:认识", "t:你", "p:。",
    ]);
  });
});

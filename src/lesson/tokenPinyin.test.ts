import { describe, expect, it } from "vitest";
import { tokenPinyin } from "./tokenPinyin.ts";

describe("tokenPinyin", () => {
  it("splits sentence pinyin by word", () => {
    expect(tokenPinyin(["这个", "小偷", "在", "门口"], "zhè ge xiǎo tōu zài mén kǒu.")).toEqual(
      ["zhège", "xiǎotōu", "zài", "ménkǒu"],
    );
  });
  it("handles 儿 both merged and on its own", () => {
    expect(tokenPinyin(["早点儿", "回来"], "zǎo diǎnr huí lái")).toEqual(["zǎodiǎnr", "huílái"]);
    expect(tokenPinyin(["一", "下", "儿"], "yí xià r")).toEqual(["yí", "xià", "r"]);
    expect(tokenPinyin(["儿子", "来"], "ér zi lái")).toEqual(["érzi", "lái"]);
  });
  it("gives up rather than guess when the counts differ", () => {
    expect(tokenPinyin(["你", "好"], "nǐ")).toBeNull();
    expect(tokenPinyin(["你"], "nǐ hǎo")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { budget, formatBatch, parseBatch, problemsIn, toDo, verdict } from "./story-english.mjs";

describe("a batch of stories to translate", () => {
  const stories = [
    { id: "a-hsk1-ch01", about: "Book: 牛郎", lines: ["他很高兴。", "一行\n二行"] },
    { id: "b-hsk1-ch01", about: "Book: 嫦娥", lines: ["太热了！"] },
  ];

  it("reads back as the same stories, a paragraph to a line", () => {
    expect(parseBatch(formatBatch(stories))).toEqual([
      { id: "a-hsk1-ch01", lines: ["他很高兴。", "一行 / 二行"] },
      { id: "b-hsk1-ch01", lines: ["太热了！"] },
    ]);
  });

  it("drops heading and bold marks", () => {
    expect(parseBatch("## a\n1 ###About the poet\n2 **Meaning:** a #1 hit")[0].lines).toEqual([
      "About the poet",
      "Meaning: a #1 hit",
    ]);
  });

  it("refuses a line without a number", () => {
    expect(() => parseBatch("## a\n1 One.\nand more")).toThrow("not a numbered line");
  });

  it("has only what isn't translated yet, each once, and only Chinese", () => {
    expect(toDo(["**BigRat**", "好。", "……", "不好。", "好。", "走。"], { "走。": "Go." })).toEqual(["好。", "不好。"]);
  });
});

describe("problems in the English", () => {
  const zh = ["天上的大人听说了悟空。", "好！", "他很生气，飞回了家。"];
  const en = ["The lord of heaven heard about Wukong.", "Good!", "He was angry and flew back home."];

  it("are none when all is well", () => {
    expect(problemsIn(zh, en)).toEqual([]);
    expect(problemsIn(['"师父......"'], ['"Master..."'])).toEqual([]);
  });

  it("are missing and extra lines", () => {
    expect(problemsIn(zh, parseBatch(`## a\n1 ${en[0]}\n3 ${en[2]}`)[0].lines)).toEqual(["2: missing"]);
    expect(problemsIn(zh, en.slice(0, 2))).toHaveLength(2);
    expect(problemsIn(zh, [...en, "More."])).toEqual(["4 lines for 3 paragraphs"]);
  });

  it("are Chinese left in, and lines too short or long for their paragraph", () => {
    expect(problemsIn(zh, [en[0], "好!", en[2]])[0]).toContain("Chinese left in");
    expect(problemsIn(zh, ["Good!", "Good!", en[2]])[0]).toContain("odd length");
  });
});

describe("the token budget", () => {
  it("grows with the text", () => {
    expect(budget([{ lines: ["一".repeat(1000)] }, { lines: ["一".repeat(500), "一".repeat(500)] }])).toBe(11400);
  });

  it("stops at one batch far over, or two in a row over", () => {
    expect(verdict([1])).toBe("GO");
    expect(verdict([1.3])).toBe("GO");
    expect(verdict([1.3, 1, 1.3])).toBe("GO");
    expect(verdict([1, 1.3, 1.3])).toBe("STOP");
    expect(verdict([1.6])).toBe("STOP");
    expect(verdict([NaN])).toBe("STOP");
  });
});

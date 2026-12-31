import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import vocabJson from "../../data/vocab.json";
import type { Vocab } from "../data/types.ts";
import { segment } from "../stories/segmenter.ts";
import { afterAnswer, allLeft, type Quiz } from "./quiz.ts";

const DIR = "data/story-quiz";
const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const levels = new Map<string, number>();
for (const v of vocabJson as Vocab[])
  levels.set(v.simplified, Math.min(v.hsk_level, levels.get(v.simplified) ?? Infinity));
const dict = { has: (w: string) => levels.has(w), maxLen: Math.max(...[...levels.keys()].map((w) => w.length)) };

type StoryText = { hsk_level: number; paragraphs_raw: string[]; title_zh: string };

// What is wrong with a story's questions, in words.
function problemsOf(quiz: Quiz, story: StoryText): string[] {
  const text = story.title_zh + story.paragraphs_raw.join("");
  const level = Math.max(2, story.hsk_level); // HSK 1 has no 为什么 or 颜色 to ask with
  return quiz.flatMap(({ q, qEn, choices, para, quote }) => {
    const zh = choices.map(([c]) => c);
    const hard = [q, ...zh]
      .flatMap((s) => segment(s.replace(/[a-z]+/gi, " "), dict))
      .filter((t) => t.kind === "word" && !text.includes(t.text) && (levels.get(t.text) ?? 9) > level);
    return [
      !story.paragraphs_raw[para] && `${q}: no paragraph ${para}`,
      !(quote && story.paragraphs_raw[para]?.includes(quote)) && `${q}: the quote is not in paragraph ${para}`,
      choices.length !== 2 && `${q}: ${choices.length} choices`,
      new Set(zh).size < zh.length && `${q}: the same choice twice`,
      // The first lessons ask in English and give no translation.
      (qEn ? choices.some(([, en]) => !en) : !/^[A-Z]/.test(q) || choices.some(([, en]) => en)) && `${q}: English missing`,
      hard.length > 0 && `${q}: too hard: ${hard.map((t) => t.text).join(" ")}`,
    ].filter((p) => p !== false);
  });
}

describe("questions about stories", () => {
  const files = readdirSync(DIR);
  it.each(files)("%s fits its story", (file) => {
    const quiz: Quiz = read(`${DIR}/${file}`);
    expect(quiz).toHaveLength(3);
    expect(problemsOf(quiz, read(`data/stories/${file}`))).toEqual([]);
  });

  it("are caught when something is wrong with them", () => {
    const story = read("data/stories/laojie-hsk3-ch01.json");
    const [good] = read(`${DIR}/laojie-hsk3-ch01.json`) as Quiz;
    const [a, b] = good.choices;
    const problem = (change: Partial<Quiz[number]>) => problemsOf([{ ...good, ...change }], story)[0];
    expect(problem({})).toBeUndefined();
    expect(problem({ para: 99 })).toContain("no paragraph");
    expect(problem({ quote: "没有这句话" })).toContain("quote");
    expect(problem({ choices: [a, a] })).toContain("twice");
    expect(problem({ choices: [a, b, ["猫", "a cat"]] })).toContain("3 choices");
    expect(problem({ choices: [a, [b[0], ""]] })).toContain("English");
    expect(problem({ qEn: undefined })).toContain("English");
    expect(problem({ choices: [a, ["因为经济危机", "x"]] })).toContain("too hard");
  });
});

describe("the ones left", () => {
  it("get a wrong one again, after the others", () => {
    let left = allLeft([{}, {}, {}] as Quiz);
    left = afterAnswer(left, false);
    expect(left).toEqual([1, 2, 0]);
    left = afterAnswer(afterAnswer(left, true), true);
    expect(left).toEqual([0]);
    expect(afterAnswer(left, false)).toEqual([0]);
    expect(afterAnswer(left, true)).toEqual([]);
  });
});

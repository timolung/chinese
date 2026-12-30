import { expect, it } from "vitest";
import { otherWords, searchOther } from "./otherWords.ts";

const words = otherWords(
  new Map([
    ["饕餮", { pinyin: "tāotiè", english: ["ferocious mythological animal"] }],
    ["AA制", { pinyin: "AAzhì", english: ["to split the bill"] }],
    ["阿巴斯", { pinyin: "Ābāsī", english: ["Abbas (name)"] }],
    ["吃", { pinyin: "chī", english: ["to eat"] }],
    ["啖", { pinyin: "dàn", english: ["to eat", "to entice"] }],
    ["饕", { pinyin: "tāo", english: ["greedy"] }],
  ]),
  new Set(["吃"]),
);
const found = (q: string) => searchOther(words, q).map((w) => w.word);

it("leaves out HSK words, and sorts by pinyin, then names, then letters", () => {
  expect(found("")).toEqual(["啖", "饕", "饕餮", "阿巴斯", "AA制"]);
});

it("finds by character, pinyin without tones, and English", () => {
  expect(found("饕")).toEqual(["饕", "饕餮"]);
  expect(found("tao tie")).toEqual(["饕餮"]);
  expect(found("eat")).toEqual(["啖"]);
  expect(found("nothing")).toEqual([]);
});

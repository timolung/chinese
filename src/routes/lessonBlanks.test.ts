import { expect, it } from "vitest";
import type { Item } from "../sentence-practice/types.ts";
import { otherMissed, outcomeOf } from "./lessonBlanks.ts";

const tok = ["我", "很", "认识", "他"];
const item: Item = { wordId: "a", word: "认识", type: "fill", sentenceId: "s", attempt: 1, blanks: [1, 2] };

it("counts a fill-in with any blank wrong as a miss, a close translation not", () => {
  expect(outcomeOf("fill", "close")).toBe("miss");
  expect(outcomeOf("fill", "correct")).toBe("correct");
  expect(outcomeOf("translate", "close")).toBe("partial");
});

it("knows which other word was filled in wrong", () => {
  expect(otherMissed(item, tok, "都|认识")).toEqual(["很"]);
  expect(otherMissed(item, tok, "很|知道")).toEqual([]);
  expect(otherMissed(item, tok, "认识|很")).toEqual(["很"]);
  expect(otherMissed({ ...item, type: "order", blanks: undefined }, tok, "都")).toEqual([]);
});

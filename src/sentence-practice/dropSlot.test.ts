import { expect, it } from "vitest";
import { dropSlot, type Box } from "./dropSlot.ts";

const word = (left: number, top: number, width = 50): Box => ({ left, top, width, height: 76 });
// Two rows: three words, then one.
const words = [word(0, 0), word(58, 0, 100), word(166, 0), word(0, 84)];

it.each([
  ["before the first", 10, 40, 0],
  ["past the middle of the first", 30, 40, 1],
  ["over the first half of a wide word", 100, 40, 1],
  ["past the middle of it", 120, 40, 2],
  ["at the end of the first row", 300, 40, 3],
  ["at the start of the second", 5, 120, 3],
  ["after the last word", 200, 120, 4],
  ["above the sentence, like its first row", 120, -30, 2],
])("%s", (_, x, y, slot) => expect(dropSlot(words, x, y)).toBe(slot));

it("is the only place in an empty sentence", () => expect(dropSlot([], 50, 50)).toBe(0));

it("stays where it is once the gap has moved the next word aside", () => {
  const gap = 58;
  const moved = [word(0, 0), word(58 - gap, 0, 100)];
  expect(dropSlot(words.slice(0, 2), 120, 40)).toBe(2);
  expect(dropSlot(moved, 120, 40)).toBe(2);
});

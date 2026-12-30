import { expect, it } from "vitest";
import { inARow } from "./inARow.ts";

it("counts back to the last miss", () => {
  expect(inARow([])).toBe(0);
  expect(inARow([true, true])).toBe(2);
  expect(inARow([true, false, true, true, true])).toBe(3);
  expect(inARow([true, true, false])).toBe(0);
});

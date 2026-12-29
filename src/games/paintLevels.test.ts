import { describe, expect, it } from "vitest";
import { paintLevels } from "./paintLevels.ts";

describe("paintLevels", () => {
  it("turns a level on or off", () => {
    expect(paintLevels([1, 3], 2, true)).toEqual([1, 2, 3]);
    expect(paintLevels([1, 3], 3, false)).toEqual([1]);
  });
  it("leaves a level already that way", () => {
    const levels = [1, 3];
    expect(paintLevels(levels, 3, true)).toBe(levels);
    expect(paintLevels(levels, 2, false)).toBe(levels);
  });
});

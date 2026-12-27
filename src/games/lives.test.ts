import { describe, expect, it } from "vitest";
import { tally } from "./lives.ts";

// "r" is a right answer, "x" a miss.
const after = (answers: string) =>
  tally([...answers].map((a) => a === "r"), { perLife: 15, perBonus: 5 });
const r = (n: number) => "r".repeat(n);

describe("lives and time won", () => {
  it("come every so many right answers, whatever is missed in between", () => {
    expect(after(r(4))).toEqual({ lives: 3, bonuses: 0 });
    expect(after(r(15))).toEqual({ lives: 3, bonuses: 3 });
    expect(after("rx" + r(4))).toEqual({ lives: 2, bonuses: 1 });
    expect(after("rx" + r(14))).toEqual({ lives: 3, bonuses: 3 });
  });
  it("are lost by a miss on the question for them, until the next one", () => {
    expect(after(r(4) + "x" + r(5))).toEqual({ lives: 2, bonuses: 0 }); // 9 right
    expect(after(r(4) + "x" + r(6))).toEqual({ lives: 2, bonuses: 1 }); // 10 right
    expect(after("x" + r(14) + "x" + r(15))).toEqual({ lives: 1, bonuses: 4 }); // 29 right
    expect(after("x" + r(14) + "x" + r(16))).toEqual({ lives: 2, bonuses: 5 }); // 30 right
  });
  it("don't include a life that a miss on the same question took", () => {
    expect(after(r(14) + "x" + r(1))).toEqual({ lives: 2, bonuses: 2 });
  });
  it("still offer a life after a miss when the question was for nothing", () => {
    const timed = (answers: string) => tally([...answers].map((a) => a === "r"), { perLife: 10 });
    expect(timed(r(9) + "xr")).toEqual({ lives: 3, bonuses: 0 });
    expect(timed("x" + r(9) + "xr")).toEqual({ lives: 1, bonuses: 0 });
  });
});

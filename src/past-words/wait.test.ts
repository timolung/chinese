import { describe, expect, it } from "vitest";
import { afterAnswer, asWait, share, timesOver, waited, type Past } from "./wait.ts";

const DAY = 86_400_000;
const T = Date.UTC(2026, 11, 31);
const past = (over: Partial<Past> = {}): Past => ({ w: 1, r: "1", t: T, ...over });

describe("the wait", () => {
  it("is about 1, 3, 9, 27 and 81 days when every answer is right, and never over 180", () => {
    let p = past();
    const waits = [p.w];
    for (let i = 0; i < 7; i++) waits.push((p = afterAnswer(p, true, p.t + p.w * DAY)).w);
    expect(waits).toEqual([1, 3, 9, 27, 81, 180, 180, 180]);
  });

  it("doesn't get shorter when asked early, and grows from the days that passed after a long break", () => {
    expect(afterAnswer(past({ w: 9 }), true, T + DAY)).toMatchObject({ w: 9, t: T + DAY });
    expect(afterAnswer(past({ w: 3 }), true, T + 20 * DAY).w).toBe(60);
  });

  it("is a third after a miss, from 1 to 3 days", () => {
    const [slip, again] = [afterAnswer(past({ w: 27 }), false, T), afterAnswer(past({ w: 3 }), false, T)];
    expect([slip.w, again.w]).toEqual([3, 1]);
    expect(afterAnswer(past({ w: 1 }), false, T).w).toBe(1);
    expect([asWait(0), asWait(400)]).toEqual([1, 180]);
  });

  it("grows less when it went badly lately", () => {
    const grow = (r: string) => afterAnswer(past({ w: 2, r }), true, T + 2 * DAY).w;
    expect(grow("111111")).toBe(6);
    expect(grow("000000")).toBeGreaterThanOrEqual(2.6);
    expect(grow("000000")).toBeLessThan(grow("110100"));
    // No answers saved yet: by how its flashcards went.
    expect(afterAnswer(past({ w: 2, r: "" }), true, T + 2 * DAY, 0).w).toBe(2.6);
  });
});

describe("how well it goes", () => {
  it("is by the last six answers, the newest most", () => {
    const after = (answers: string) => [...answers].reduce((p, a) => afterAnswer(p, a === "1", T), past({ r: "" })).r;
    expect(share(after("0000000000" + "11111"))).toBeCloseTo(0.95, 2);
    expect(share(after("1".repeat(20) + "000"))).toBeLessThan(0.5);
  });
});

describe("reading", () => {
  it("counts the days before it half", () => {
    expect(waited(past({ s: T + 8 * DAY }), T + 9 * DAY)).toBe(5);
    expect(waited(past({ s: T + 8 * DAY }), T + 8 * DAY)).toBe(4);
    expect(waited(past({ s: T - DAY }), T + 9 * DAY)).toBe(9);
  });

  it("every day still brings a word up, after twice its wait", () => {
    const over = (day: number) => timesOver(past({ w: 9, s: T + day * DAY }), T + day * DAY) >= 1;
    expect([over(17), over(18)]).toEqual([false, true]);
  });
});

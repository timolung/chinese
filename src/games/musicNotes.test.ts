import { describe, expect, it } from "vitest";
import { rightNotes } from "../feedback/notes.ts";
import { glide, MUSIC_STEPS, stepNotes, stepSeconds, type MusicNote } from "./musicNotes.ts";

const PACES = Array.from({ length: 101 }, (_, i) => i / 100);
const STEPS = Array.from({ length: MUSIC_STEPS }, (_, i) => i);
const loop = (pace: number) => STEPS.flatMap((s) => stepNotes(s, pace));
const perSecond = (pace: number) => loop(pace).length / (MUSIC_STEPS * stepSeconds(pace));
const total = (notes: { gain: number }[]) => notes.reduce((sum, n) => sum + n.gain, 0);

describe("game music", () => {
  it("gets faster and fuller with the pace, and never eases off", () => {
    for (let i = 1; i < PACES.length; i++) {
      expect(stepSeconds(PACES[i])).toBeLessThan(stepSeconds(PACES[i - 1]));
      expect(perSecond(PACES[i])).toBeGreaterThan(perSecond(PACES[i - 1]));
      expect(total(loop(PACES[i]))).toBeGreaterThanOrEqual(total(loop(PACES[i - 1])));
    }
    expect(stepSeconds(0) / stepSeconds(1)).toBeGreaterThan(1.5);
    expect(perSecond(1)).toBeGreaterThan(4 * perSecond(0));
  });
  it("fades each part in instead of jumping", () => {
    for (const step of STEPS)
      for (let i = 1; i < PACES.length; i++)
        expect(total(stepNotes(step, PACES[i])) - total(stepNotes(step, PACES[i - 1]))).toBeLessThan(0.01);
  });
  it("glides to a new pace, up or down, and stays there", () => {
    const after = (from: number, to: number, seconds: number) => {
      let pace = from;
      for (let s = 0; s < seconds * 10; s++) {
        const next = glide(pace, to, 0.1);
        expect(Math.abs(next - pace)).toBeLessThan(0.01);
        pace = next;
      }
      return pace;
    };
    expect(after(0.9, 0.9 - 5 / 60, 1)).toBeGreaterThan(0.82); // 5 seconds earned
    expect(after(0.9, 0.9 - 5 / 60, 2)).toBeCloseTo(0.9 - 5 / 60);
    expect(after(0.5, 0.55, 2)).toBeCloseTo(0.55);
  });
  it("is never silent for long", () => {
    for (let s = 0; s < MUSIC_STEPS; s += 8) expect(stepNotes(s, 0).length).toBeGreaterThan(0);
  });
  it("only has strings in G A B D E, which go with the answer sounds", () => {
    const names = loop(1)
      .filter((n) => n.kind === "string")
      .map((n) => ((Math.round(12 * Math.log2(n.hz / 196)) % 12) + 12) % 12);
    expect([...new Set(names)].sort((a, b) => a - b)).toEqual([0, 2, 4, 7, 9]);
  });
  it("keeps every step well below the right sound", () => {
    // How strong it is on average: a string is made to 0.14, a sine is 0.71.
    const power = (notes: MusicNote[]) =>
      notes.reduce((sum, n) => sum + (n.gain * (n.kind === "string" ? 0.14 : 0.71)) ** 2, 0);
    const right = rightNotes(0).reduce((sum, n) => sum + (n.gain * 0.58) ** 2, 0);
    for (const step of STEPS) expect(power(stepNotes(step, 1))).toBeLessThan(right / 4);
  });
});

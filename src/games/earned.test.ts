import { describe, expect, it } from "vitest";
import { rightNotes } from "../feedback/notes.ts";
import { earnedNotes } from "./earned.ts";

const time = earnedNotes({ seconds: 5, life: false });
const life = earnedNotes({ seconds: 0, life: true });
const both = earnedNotes({ seconds: 5, life: true });

describe("the sounds for time and lives earned", () => {
  it("has a different one for each, and for both at once", () => {
    const sounds = [time, life, both, rightNotes(4), rightNotes(9)].map((n) => JSON.stringify(n));
    expect(new Set(sounds).size).toBe(5);
  });
  it("is over in not much more than a second", () => {
    for (const notes of [time, life, both])
      expect(Math.max(...notes.map((n) => n.at + n.len))).toBeLessThan(1.1);
  });
  it("only has notes of G A B D E, like the music", () => {
    for (const { hz, to } of [...time, ...life, ...both])
      for (const f of [hz, to ?? hz])
        expect([0, 2, 4, 7, 9]).toContain((Math.round(12 * Math.log2(f / 196)) + 120) % 12);
  });
});

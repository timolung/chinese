import { describe, expect, it } from "vitest";
import type { Note } from "../feedback/notes.ts";
import { END_NOTES } from "./endNotes.ts";

const { completed, gameOver } = END_NOTES;
const first = (notes: Note[]) => notes[0].hz;
const last = (notes: Note[]) => Math.max(...notes.filter((n) => n.wave === "triangle").slice(-2).map((n) => n.hz));

describe("the sounds at the end of a game", () => {
  it("goes up when completed and down when out of lives", () => {
    expect(last(completed)).toBeGreaterThan(first(completed));
    expect(last(gameOver)).toBeLessThan(first(gameOver));
    expect(gameOver.every((n) => (n.to ?? n.hz) <= n.hz)).toBe(true);
  });
  it("is over in under two seconds", () => {
    for (const notes of [completed, gameOver])
      expect(Math.max(...notes.map((n) => n.at + n.len))).toBeLessThan(2);
  });
});

// How a game ended, and the sound for it, from the same scale as the music.

import type { Note } from "../feedback/notes.ts";

export type End = "completed" | "gameOver"; // gameOver = out of lives

const note = (hz: number, at: number, len: number, gain: number): Note => ({
  hz,
  at,
  len,
  gain,
  wave: "triangle",
});

export const END_NOTES: Record<End, Note[]> = {
  // A little fanfare: three short ones, up, and a chord that rings.
  completed: [
    note(587.33, 0, 0.1, 0.1),
    note(587.33, 0.1, 0.1, 0.1),
    note(587.33, 0.2, 0.1, 0.1),
    note(783.99, 0.32, 0.26, 0.11),
    note(987.77, 0.5, 0.2, 0.11),
    ...[783.99, 987.77, 1174.66].map((hz) => note(hz, 0.66, 1, 0.06)),
    { ...note(392, 0.66, 0.8, 0.06), wave: "sine" },
    { ...note(2349.32, 0.66, 0.7, 0.015), wave: "sine" },
  ],
  // Down step by step, and the last one sags.
  gameOver: [
    note(493.88, 0, 0.24, 0.13),
    note(440, 0.2, 0.24, 0.13),
    note(392, 0.4, 0.26, 0.13),
    { ...note(329.63, 0.62, 1, 0.12), to: 311.13 },
    { ...note(246.94, 0.62, 1, 0.09), to: 233.08 },
  ],
};

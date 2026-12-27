// What a right answer earned on top of the point, and the sound for it, which
// takes the place of the right one. From the same scale as the music.

import type { Note } from "../feedback/notes.ts";

export type Earned = { seconds: number; life: boolean };

const note = (hz: number, at: number, len: number, gain: number): Note => ({
  hz,
  at,
  len,
  gain,
  wave: "triangle",
});
const glow = (hz: number, at: number, len: number, gain: number): Note => ({
  ...note(hz, at, len, gain),
  wave: "sine",
});

// Five quick ones up, like seconds running back.
const run = (apart: number) =>
  [783.99, 880, 987.77, 1174.66, 1318.51].map((hz, i) => note(hz, i * apart, 0.1, 0.1));

const TIME = [...run(0.06), note(1318.51, 0.24, 0.4, 0.05), glow(2637.02, 0.24, 0.45, 0.025)];

// Slides up into a warm chord.
const LIFE: Note[] = [
  { ...note(293.66, 0, 0.3, 0.12), to: 392 },
  note(493.88, 0.16, 0.5, 0.08),
  note(587.33, 0.24, 0.5, 0.08),
  note(783.99, 0.34, 0.6, 0.1),
  glow(392, 0.34, 0.6, 0.07),
];

// The run, straight into a bigger chord.
const BOTH: Note[] = [
  ...run(0.05),
  ...[783.99, 987.77, 1174.66].map((hz) => note(hz, 0.27, 0.75, 0.055)),
  note(1567.98, 0.27, 0.8, 0.07),
  glow(392, 0.27, 0.75, 0.08),
  glow(3135.96, 0.27, 0.6, 0.02),
];

export const earnedNotes = ({ seconds, life }: Earned): Note[] =>
  seconds > 0 && life ? BOTH : life ? LIFE : TIME;

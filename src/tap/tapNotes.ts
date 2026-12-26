// The two tap sounds, like drops of water: every note slides. Opening something
// is a deep drop, going to a tab or flipping a switch a light tick, up for on and
// down for off. From the same scale as the right sound.

import type { Note } from "../feedback/notes.ts";

export type TapSound = "open" | "pick" | "on" | "off";

const slide = (hz: number, to: number, len: number, gain: number): Note[] => [
  { hz, to, at: 0, len, gain, wave: "sine" },
];

export const TAP_NOTES: Record<TapSound, Note[]> = {
  open: slide(196, 392, 0.14, 0.13), // G3 to G4
  pick: slide(392, 587.33, 0.065, 0.075), // G4 to D5
  on: slide(392, 659.26, 0.07, 0.075), // G4 to E5
  off: slide(659.26, 392, 0.07, 0.075),
};

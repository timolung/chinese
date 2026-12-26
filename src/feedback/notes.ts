// The sounds for a right and a wrong answer, as notes to play.

export type Note = {
  hz: number;
  to?: number; // slides here from hz
  at: number; // seconds from the start
  len: number;
  gain: number;
  wave: OscillatorType;
};

// Semitones above the first for each right answer in a row: a pentatonic
// scale, nearly two octaves of it.
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

const CHORD = [1, 1.25, 1.5, 2]; // major, up to the octave
const LONG_CHORD = [...CHORD, 2.5, 3, 4];

// A quick run up a chord whose last note glows, over a soft low one. Every
// fifth right answer in a row runs an octave further. `before`: right answers
// in a row before this one.
export function rightNotes(before: number): Note[] {
  const root = 392 * 2 ** (STEPS[Math.min(before, STEPS.length - 1)] / 12);
  const fifth = before % 5 === 4;
  const chord = fifth ? LONG_CHORD : CHORD;
  const end = (chord.length - 1) * 0.042;
  const top = root * chord[chord.length - 1];
  return [
    { hz: root, at: 0, len: 0.28, gain: 0.07, wave: "sine" },
    ...chord.map((x, i): Note => {
      const last = i === chord.length - 1;
      return { hz: root * x, at: i * 0.042, len: last ? 0.34 : 0.13, gain: 0.1, wave: "triangle" };
    }),
    // The glow: slightly off the last note, and an octave above it.
    { hz: top * 1.004, at: end, len: fifth ? 0.75 : 0.45, gain: 0.045, wave: "sine" },
    { hz: top * 2, at: end, len: fifth ? 0.6 : 0.3, gain: 0.023, wave: "sine" },
  ];
}

// Two soft notes falling. Much lower would be lost on a phone's speaker.
export const WRONG_NOTES: Note[] = [
  { hz: 329.63, at: 0, len: 0.16, gain: 0.18, wave: "triangle" },
  { hz: 246.94, at: 0.11, len: 0.24, gain: 0.18, wave: "triangle" },
];

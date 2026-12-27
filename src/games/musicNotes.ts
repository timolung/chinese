// The game music: a guzheng tune over a soft drum, as notes to play at each
// step. 16 steps to a bar, four bars, then round again. `pace` runs from 0
// (calm) to 1: the music gets faster, and more of it joins in.

export type MusicNote = {
  kind: "string" | "tone";
  hz: number;
  to?: number; // slides here from hz
  gain: number;
  len: number; // seconds
};

export const MUSIC_STEPS = 64;

// Tuned by ear against the answer sounds, which stay well above it.
const LEVEL = 0.296;

// Only the notes G A B D E, which go with the right and wrong sounds.
const SCALE = [0, 2, 4, 7, 9];
// 0 is the G below middle C. Much lower would be lost on a phone's speaker.
const hzOf = (n: number) => 196 * 2 ** (Math.floor(n / 5) + SCALE[(n + 5) % 5] / 12);

const ROOTS = [-1, 0, 1, 2]; // one per bar
const _ = null;
const TUNE = [
  [9, _, _, 8, _, _, 7, _, 8, _, _, _, 6, _, 7, _],
  [8, _, _, 7, _, _, 5, _, 6, _, _, _, 5, _, 3, _],
  [6, _, _, 7, _, _, 8, _, 9, _, 10, _, 9, _, 8, _],
  [7, _, _, 6, _, _, 5, _, 7, _, _, _, _, _, 8, _],
];

export const stepSeconds = (pace: number) => 60 / (100 + 70 * pace) / 4;

// The pace the music plays at, `seconds` later: it glides to where the game is, as
// that can jump, both up and down.
const PER_SECOND = 0.06;
export const glide = (pace: number, to: number, seconds: number) =>
  pace + Math.max(-PER_SECOND * seconds, Math.min(PER_SECOND * seconds, to - pace));

// How far something that joins in at this pace has faded in.
const joined = (pace: number, from: number) => Math.min(1, Math.max(0, (pace - from) / 0.14));

const string = (n: number, gain: number, len = 0.7): MusicNote => ({ kind: "string", hz: hzOf(n), gain, len });
const drum = (gain: number): MusicNote => ({ kind: "tone", hz: 300, to: 135, gain, len: 0.12 });
const woodblock = (gain: number): MusicNote => ({ kind: "tone", hz: 988, gain, len: 0.035 });

export function stepNotes(step: number, pace: number): MusicNote[] {
  const at = step % 16;
  const bar = Math.floor(step / 16) % 4;
  const tune = TUNE[bar][at];
  const wholeTune = joined(pace, 0.2);
  const beat = joined(pace, 0.45);
  const high = joined(pace, 0.7);

  const notes: MusicNote[] = [];
  if (at % 8 === 0) notes.push(string(ROOTS[bar], 0.3));
  if (at === 0 || at === 6 || at === 10) notes.push(drum(0.16));
  // Two notes a bar are there from the start.
  if (tune !== null) notes.push(string(tune, 0.32 * (at % 8 === 0 ? 1 : wholeTune)));
  if (at % 4 === 2) notes.push(woodblock(0.14 * beat));
  if (at % 8 === 4) notes.push(drum(0.14 * beat));
  if (at % 2 === 1) notes.push(string(ROOTS[bar] + (at % 4 === 1 ? 10 : 12), 0.2 * high, 0.3));
  return notes.map((n) => ({ ...n, gain: n.gain * LEVEL })).filter((n) => n.gain > 0.001);
}

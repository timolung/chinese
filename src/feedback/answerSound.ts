// A short sound for a right or wrong answer, made in the browser. Call it only
// when the app itself judges the answer, not when the user does.
//
// It leaves the phone's audio session alone, so a silent phone stays silent and
// a podcast plays on, until speak.ts makes the page a media player.

import { getSoundOn } from "../settings/useSoundPref.ts";
import { rightNotes, WRONG_NOTES, type Note } from "./notes.ts";

const TOO_LATE = 200; // ms

let ctx: AudioContext | null = null;
let inARow = 0;

// An iPhone can leave the context stuck once the app was in the background, so
// start over with a new one.
if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    void ctx?.close().catch(() => {});
    ctx = null;
  });

function play(notes: Note[], click = false): void {
  if (!getSoundOn("effects")) return;
  try {
    const c = (ctx ??= new AudioContext());
    const asked = performance.now();
    // Without a tap this can wait for the next one. Then it is too late.
    c.resume().then(
      () => {
        if (performance.now() - asked >= TOO_LATE) return;
        if (click) playClick(c);
        for (const note of notes) playNote(c, note);
      },
      () => {},
    );
  } catch {
    /* no sound here */
  }
}

function playNote(c: AudioContext, { hz, at, len, gain, wave }: Note): void {
  const start = c.currentTime + at;
  const volume = new GainNode(c, { gain: 0 });
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(gain, start + 0.004);
  volume.gain.exponentialRampToValueAtTime(0.0005, start + len);
  const tone = new OscillatorNode(c, { type: wave, frequency: hz });
  tone.connect(volume).connect(c.destination);
  tone.start(start);
  tone.stop(start + len);
}

// A few milliseconds of hiss, so a right pick feels like it lands.
function playClick(c: AudioContext): void {
  const buffer = c.createBuffer(1, Math.round(c.sampleRate * 0.012), c.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const x = Math.random() * 2 - 1;
    data[i] = 0.17 * (x - last) * Math.exp(-i / (c.sampleRate * 0.002));
    last = x;
  }
  const hiss = new AudioBufferSourceNode(c, { buffer });
  hiss.connect(c.destination);
  hiss.start();
}

export function answerSound(right: boolean): void {
  play(right ? rightNotes(inARow) : WRONG_NOTES, right);
  inARow = right ? inARow + 1 : 0;
}

// Call when a game, lesson or practice round is opened or started again.
export function newStreak(): void {
  inARow = 0;
}

// Call in a tap when the next sound may come without one: an iPhone only lets
// sound start in a tap.
export const readyAnswerSound = () => play([]);

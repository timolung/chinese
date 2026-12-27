// The one audio context for sounds made in the browser, and what they are made
// of.
//
// It leaves the phone's audio session alone, so a silent phone stays silent and
// a podcast plays on, until speak.ts makes the page a media player.

import type { Note } from "./notes.ts";

const TOO_LATE = 200; // ms

let ctx: AudioContext | null = null;

// An iPhone can leave the context stuck once the app was in the background, so
// start over with a new one.
if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    void ctx?.close().catch(() => {});
    ctx = null;
  });

// While the phone or computer switches its speaker, the clock can be no number, and
// a sound set to it throws.
const hasClock = (c: AudioContext) => Number.isFinite(c.currentTime);

// Runs `sound` once audio is ready. Dropped if that takes too long.
export function withAudio(sound: (c: AudioContext) => void): void {
  try {
    const c = (ctx ??= new AudioContext());
    const asked = performance.now();
    // Without a tap this can wait for the next one. Then it is too late.
    c.resume().then(
      () => {
        if (performance.now() - asked < TOO_LATE && hasClock(c)) sound(c);
      },
      () => {},
    );
  } catch {
    /* no sound here */
  }
}

// Call in a tap when the next sound may come without one: an iPhone only lets
// sound start in a tap.
export const wakeAudio = () => withAudio(() => {});

// For sound that goes on by itself: null while it can't be heard.
export const runningAudio = () => (ctx?.state === "running" && hasClock(ctx) ? ctx : null);

export function playNote(
  c: BaseAudioContext,
  { hz, to, at, len, gain, wave }: Note,
  out: AudioNode = c.destination,
): void {
  const start = c.currentTime + at;
  const volume = new GainNode(c, { gain: 0 });
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(gain, start + 0.004);
  volume.gain.exponentialRampToValueAtTime(0.0005, start + len);
  const tone = new OscillatorNode(c, { type: wave, frequency: hz });
  if (to) {
    tone.frequency.setValueAtTime(hz, start);
    tone.frequency.exponentialRampToValueAtTime(to, start + len * 0.6);
  }
  tone.connect(volume).connect(out);
  tone.start(start);
  tone.stop(start + len);
}

// A few milliseconds of hiss, so a right pick feels like it lands.
export function playClick(c: BaseAudioContext): void {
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

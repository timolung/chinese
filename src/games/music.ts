// Plays the game music while a game runs. The audio clock keeps the beat, as
// timers come late when the page is busy: a timer only hands over the notes
// that are due soon.

import { playNote, runningAudio } from "../feedback/audio.ts";
import { glide, MUSIC_STEPS, stepNotes, stepSeconds, type MusicNote } from "./musicNotes.ts";

const EVERY = 50; // ms between looks at what is due
const AHEAD = 0.15; // seconds
const LOW = 0.3; // the volume while something else should be heard
const LOWER_MS = 500;
const SAYING_MS = 2500; // at most: some browsers never say that speech ended

let timer: ReturnType<typeof setInterval> | undefined;
let paceNow = () => 0; // of the game
let pace = 0; // of the music
let step = 0;
let due = 0; // when the next step sounds, on the audio clock
let volume: GainNode | null = null; // for all of the music
let lowered = false;
let lowUntil = 0;
let sayingUntil = 0;

export function startMusic(paceOfGame: () => number): void {
  stopMusic();
  paceNow = () => Math.min(1, Math.max(0, paceOfGame()));
  step = 0;
  timer = setInterval(tick, EVERY);
}

export function stopMusic(): void {
  clearInterval(timer);
  volume?.gain.setTargetAtTime(0, volume.context.currentTime, 0.08);
  volume = null;
}

// For a moment, so what plays now stands out.
export function lowerMusic(): void {
  lowUntil = performance.now() + LOWER_MS;
  setVolume();
}

if (typeof window !== "undefined")
  window.addEventListener("app:speak-start", () => {
    sayingUntil = performance.now() + SAYING_MS;
    lowerMusic();
  });

function setVolume(): void {
  if (!volume) return;
  const now = performance.now();
  const low = now < lowUntil || (now < sayingUntil && window.speechSynthesis.speaking);
  if (low === lowered) return;
  lowered = low;
  volume.gain.setTargetAtTime(low ? LOW : 1, volume.context.currentTime, low ? 0.02 : 0.1);
}

function tick(): void {
  const c = runningAudio();
  if (!c) return; // join in once there is sound
  if (volume?.context !== c) {
    volume = new GainNode(c);
    volume.connect(c.destination);
    lowered = false;
    due = 0;
    pace = paceNow();
  }
  setVolume();
  if (due < c.currentTime) due = c.currentTime + 0.03; // late: go on from here
  while (due < c.currentTime + AHEAD) {
    for (const note of stepNotes(step, pace)) play(c, note, volume);
    due += stepSeconds(pace);
    pace = glide(pace, paceNow(), stepSeconds(pace));
    step = (step + 1) % MUSIC_STEPS;
  }
}

function play(c: AudioContext, note: MusicNote, out: GainNode): void {
  const { kind, hz, gain, len } = note;
  if (kind === "tone") return playNote(c, { ...note, at: due - c.currentTime, wave: "sine" }, out);
  const fade = new GainNode(c, { gain: 0 });
  fade.gain.setValueAtTime(0, due);
  fade.gain.linearRampToValueAtTime(gain, due + 0.004);
  fade.gain.exponentialRampToValueAtTime(0.0005, due + len);
  const source = new AudioBufferSourceNode(c, { buffer: stringSound(c.sampleRate, hz) });
  source.connect(fade).connect(out);
  source.start(due);
  source.stop(due + len);
}

const strings = new Map<string, AudioBuffer>();

// A plucked string: noise going round in a loop, a little duller each time.
function stringSound(rate: number, hz: number): AudioBuffer {
  const key = `${rate} ${hz}`;
  const made = strings.get(key);
  if (made) return made;
  const SIZE = 4096;
  const SECONDS = 0.7;
  const line = Float32Array.from({ length: SIZE }, () => Math.random() * 2 - 1);
  const data = new Float32Array(Math.round(rate * SECONDS));
  for (let n = 0; n < data.length; n++) {
    const from = ((n % SIZE) - (rate / hz - 0.5) + SIZE) % SIZE;
    const i = Math.floor(from);
    const part = from - i; // between two samples
    const before = line[(i + SIZE - 1) % SIZE];
    const value = line[i] + (line[(i + 1) % SIZE] - line[i]) * part;
    line[n % SIZE] = 0.498 * (value + before + (line[i] - before) * part);
    const s = n / rate;
    data[n] = value * Math.min(1, s * 600) * Math.min(1, (SECONDS - s) * 12);
  }
  // Every pluck starts differently. Make them equally loud.
  const start = data.subarray(0, Math.round(rate * 0.2));
  const loud = Math.sqrt(start.reduce((sum, v) => sum + v * v, 0) / start.length);
  const buffer = new AudioBuffer({ length: data.length, sampleRate: rate });
  buffer.copyToChannel(data.map((v) => (v * 0.14) / loud), 0);
  strings.set(key, buffer);
  return buffer;
}

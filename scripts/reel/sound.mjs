// The reel's music and effects, made from nothing: no samples, so no licence.
// 120 beats a minute in a pentatonic scale, on a plucked string.

import { writeFileSync } from "node:fs";
import { AT, BYE, COMPARE, CONGRATS, COUNT, FPS, JOKE, LENGTH, MONTH, SWEEP } from "./timeline.mjs";

const RATE = 44100;
const TAU = Math.PI * 2;
const at = (frame) => frame / FPS;
const beat = (frame, beats) => at(frame) + beats * 0.5;
// Steps up a pentatonic scale from D3.
const SCALE = [0, 2, 4, 7, 9];
const note = (step) => 146.83 * 2 ** (Math.floor(step / 5) + SCALE[((step % 5) + 5) % 5] / 12);

export function makeSound(path, clips) {
  const n = Math.round(at(LENGTH) * RATE);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const drums = new Float32Array(n); // what the rest makes room for
  let seed = 1;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1;

  // Adds a sound of `len` seconds. Past the end it carries on at the start, so
  // the loop has no seam.
  function put(time, len, fn, { gain = 1, pan = 0 } = {}) {
    const start = Math.round(time * RATE);
    for (let i = 0; i < len * RATE; i++) {
      const v = fn(i / RATE, i) * gain;
      const k = (start + i) % n;
      left[k] += v * (1 - Math.max(0, pan));
      right[k] += v * (1 + Math.min(0, pan));
    }
  }

  // ---- instruments
  const kick = (t, gain = 0.62) => {
    let phase = 0;
    put(t, 0.32, (s) => {
      phase += (TAU * (46 + 130 * Math.exp(-s * 34))) / RATE;
      return Math.sin(phase) * Math.exp(-s * 9);
    }, { gain });
    const start = Math.round(t * RATE);
    for (let i = 0; i < 0.2 * RATE && start + i < n; i++) drums[start + i] = Math.max(drums[start + i], gain * (1 - i / (0.2 * RATE)));
  };
  const hiss = (cut) => {
    let last = 0;
    let low = 0;
    return () => {
      const x = noise();
      low += cut * (x - low);
      const v = x - low;
      last = v;
      return last;
    };
  };
  const clap = (t, gain = 0.6) => {
    const h = hiss(0.25);
    put(t, 0.22, (s) => h() * (Math.exp(-s * 26) + (s < 0.03 ? 0.7 * Math.exp(-((s * 100) % 1) * 5) : 0)), { gain });
  };
  const hat = (t, gain = 0.12, pan = 0.3) => {
    const h = hiss(0.75);
    put(t, 0.06, (s) => h() * Math.exp(-s * 85), { gain, pan });
  };
  const tock = (t, pitch = 1100, gain = 0.4) =>
    put(t, 0.09, (s) => (Math.sin(TAU * pitch * s) + 0.5 * Math.sin(TAU * pitch * 2.71 * s)) * Math.exp(-s * 70), { gain });
  // Karplus-Strong: a burst of noise in a short loop that dulls as it rings.
  // `bend` slides up into the note, as on a guzheng.
  const pluck = (t, step, { gain = 0.34, len = 0.9, pan = 0, bend = 0, dull = 0.5 } = {}) => {
    const f = note(step);
    const line = Float32Array.from({ length: 4096 }, noise);
    let w = 0;
    put(t, len, (s) => {
      const period = RATE / (f * 2 ** ((-bend * Math.exp(-s * 26)) / 12)) - dull / 2; // the dulling takes that long
      const read = (w - period + 8192) % 4096;
      const i = Math.floor(read);
      const a = line[i];
      const b = line[(i + 1) % 4096];
      const v = a + (b - a) * (read - i);
      const c = line[(i + 4095) % 4096];
      const older = c + (a - c) * (read - i);
      line[w] = 0.9965 * (v * (1 - dull / 2) + older * (dull / 2));
      w = (w + 1) % 4096;
      return v * Math.min(1, s * 400) * Math.min(1, (len - s) * 12);
    }, { gain: gain * 1.9, pan });
  };
  const bass = (t, step, len = 0.22, gain = 0.2) => {
    const f = note(step) / 2;
    put(t, len, (s) => Math.tanh(1.8 * (Math.sin(TAU * f * s) + 0.6 * Math.sin(TAU * 2 * f * s) + 0.3 * Math.sin(TAU * 4 * f * s))) * Math.min(1, s * 200) * Math.min(1, (len - s) * 40), { gain });
  };
  const bell = (t, step, gain = 0.3, len = 2.2) => {
    const f = note(step);
    put(t, len, (s) => Math.sin(TAU * f * s + 2.4 * Math.exp(-s * 5) * Math.sin(TAU * f * 3.01 * s)) * Math.exp(-s * 2.6) * Math.min(1, (len - s) * 8), { gain });
  };
  const pad = (t, len, steps, gain = 0.06) =>
    steps.forEach((step, i) => {
      const f = note(step);
      put(t, len, (s) => (Math.sin(TAU * f * s) + 0.5 * Math.sin(TAU * f * 1.004 * s) + 0.25 * Math.sin(TAU * 2 * f * s)) * Math.min(1, s * 3) * Math.min(1, (len - s) * 5), { gain, pan: (i - 1) * 0.4 });
    });
  // Air: rises to the end, or falls away from the start.
  const whoosh = (t, len, { rise = false, gain = 0.3, pan = 0 } = {}) => {
    let low = 0;
    let band = 0;
    put(t, len, (s) => {
      const p = s / len;
      const e = rise ? p ** 2.4 : Math.sin(Math.PI * Math.min(1, p)) ** 1.5;
      const cut = 0.02 + 0.3 * (rise ? p ** 2 : e);
      low += cut * (noise() - low);
      band += cut * (low - band);
      return (low - band) * 3.2 * e;
    }, { gain, pan });
  };
  const buzzer = (t, gain = 0.3) =>
    put(t, 0.36, (s) => {
      const saw = (f) => 2 * ((f * s) % 1) - 1;
      return Math.tanh(1.5 * (saw(98) + saw(103.5))) * (s < 0.13 || s > 0.17 ? 1 : 0) * Math.min(1, (0.36 - s) * 40);
    }, { gain });
  const boom = (t, gain = 0.7) => {
    let phase = 0;
    put(t, 1.1, (s) => {
      phase += (TAU * (34 + 70 * Math.exp(-s * 9))) / RATE;
      return Math.tanh(1.6 * Math.sin(phase)) * Math.exp(-s * 3.4);
    }, { gain });
  };

  const crash = (t, gain = 0.4, len = 1.4) => {
    const h = hiss(0.45);
    put(t, len, (s) => h() * (Math.exp(-s * 4.2) + 0.6 * Math.exp(-s * 40)) * Math.min(1, (len - s) * 8), { gain });
  };
  // An old games console.
  const chip = (t, step, len, gain = 0.1) => {
    const f = note(step);
    put(t, len, (s) => (((f * s) % 1) < 0.5 ? 1 : -1) * Math.exp(-s * 5) * Math.min(1, s * 600) * Math.min(1, (len - s) * 60), { gain });
  };
  // Runs at a rate that goes up from `slow` to `fast` a second: a roll.
  const roll = (from, to, slow, fast, hit) => {
    for (let t = from; t < to; ) {
      const p = (t - from) / (to - from);
      hit(t, p);
      t += 1 / (slow + (fast - slow) * p);
    }
  };

  // The shades fall, land and glint.
  const shadesOn = (t) => {
    whoosh(t - 0.2, 0.24, { gain: 0.6 });
    tock(t, 2100, 0.45);
    clap(t, 0.4);
    [20, 22, 25].forEach((s, i) => bell(t + 0.05 + i * 0.05, s, 0.12, 1));
  };

  // ---- the puzzle: a clock, and air building up
  const clock = (AT.miss - AT.grid) / 15;
  for (let i = 0; i < clock; i++) {
    tock(beat(AT.grid, i), i % 2 ? 880 : 1175, 0.5);
    kick(beat(AT.grid, i), 0.4);
    if (i > clock - 5) tock(beat(AT.grid, i + 0.5), 1320, 0.2);
    if (i > clock - 3) [0.25, 0.75].forEach((x) => tock(beat(AT.grid, i + x), 1560, 0.16));
  }
  whoosh(at(AT.grid) + 0.5, at(AT.miss) - 0.5, { rise: true, gain: 0.5 });
  [0, 2, 4, 5].forEach((b, i) => pluck(beat(AT.grid, b), [0, 0, 1, 2][i], { gain: 0.2, dull: 0.9 }));

  // ---- the miss, silence, and into the character
  kick(at(AT.miss));
  buzzer(at(AT.miss));
  tock(at(AT.miss + 21), 1760, 0.25);
  whoosh(at(AT.zoom) - 0.05, at(AT.pair - AT.zoom) + 0.05, { rise: true, gain: 1 });

  // ---- drums and bass from the first win until "your turn"
  const ROOTS = [0, 0, 3, 4, 0, 0, 2, 3]; // two beats each
  const from = AT.pair;
  const beats = (AT.yourTurn - from) / 15;
  const top = AT.wall + COUNT.done; // 10,943
  const dropped = AT.game + JOKE.line;
  // How loud the band plays: it thins out under the count, leaves the fire and
  // the dark alone, and rests twice more.
  const level = (f) => {
    if (f >= top && f < dropped) return 0;
    if (f >= AT.wall && f < top) return 0.7 - (0.4 * (f - AT.wall)) / COUNT.done;
    const rests = (f >= AT.read + CONGRATS - 15 && f < AT.read + CONGRATS) || (f >= AT.timed + 90 && f < AT.timed + 98);
    return rests ? 0 : 1;
  };
  // Eight beats are a phrase. The one after the drop waits for it.
  const PHRASE = 8 * 15;
  const wait = (dropped - from) % PHRASE;
  for (let b = 0; b < beats; b++) {
    const f = from + b * 15;
    const loud = level(f);
    if (!loud) continue;
    const root = ROOTS[Math.floor((f - from - (f < dropped ? 0 : wait)) / 30) % 8];
    kick(at(f));
    if (b % 2 && f >= AT.read) clap(at(f), 0.6 * loud); // held back while there is something to read
    hat(beat(f, 0.5), 0.34 * loud);
    if (f >= AT.timed) [0.25, 0.75].forEach((x) => hat(beat(f, x), 0.18, -0.3));
    bass(beat(f, 0.5), root, 0.22, 0.2 * loud);
    if (b % 2) bass(beat(f, 0.75), root + 5, 0.1, 0.15 * loud);
    else bass(at(f), root, 0.2, 0.15 * loud);
  }
  // The tune: one bar and its answer.
  const TUNE = [[0, 10], [0.5, 12], [1, 13], [1.75, 12], [2, 10], [2.75, 9], [3, 10], [4, 12], [4.5, 13], [5, 15], [5.75, 13], [6, 12], [6.5, 10], [7, 9]];
  for (let bar = 0; bar < beats / 8; bar++)
    for (const [b, step] of TUNE) {
      const start = from + bar * PHRASE;
      const f = start + b * 15 + (start + wait < dropped ? 0 : wait);
      // The timed game plays its own.
      if (f >= AT.yourTurn || !level(f) || (f >= AT.timed && f < AT.lookalikes)) continue;
      pluck(at(f), step, { gain: 0.3 * level(f), bend: b % 2 ? 0 : 2, pan: b % 2 ? 0.25 : -0.25 });
    }

  // ---- "You just read Chinese."
  boom(at(AT.pair));
  bell(at(AT.pair), 10, 0.3);
  pluck(at(AT.pair + COMPARE.long), 10, { gain: 0.3, bend: 3 });
  bell(at(AT.pair + COMPARE.mo + 16), 13, 0.24);
  whoosh(at(AT.pair + COMPARE.short) - 0.28, 0.34, { gain: 0.8 });
  whoosh(at(AT.pair + COMPARE.lines), at(COMPARE.gap - COMPARE.lines), { gain: 0.5 });
  for (let f = COMPARE.gap; f < AT.read - AT.pair; f += 15) tock(at(AT.pair + f), 740, 0.24); // the gap, flashing
  bell(at(AT.pair + COMPARE.wei + 16), 12, 0.24);
  boom(at(AT.read));
  // "Congrats!" runs up; a beat of nothing; then the rest.
  [5, 7, 8, 10, 12].forEach((s, i) => pluck(at(AT.read) + i * 0.055, s, { gain: 0.22, len: 0.6 }));
  whoosh(at(AT.read), 0.6, { gain: 0.7 });
  boom(at(AT.read + CONGRATS), 0.6);
  [10, 12, 14, 15].forEach((s, i) => bell(at(AT.read + CONGRATS) + i * 0.045, s, 0.16));

  // ---- the number: everything goes up with it, and stops with it
  const peak = at(top);
  const counted = at(COUNT.done);
  // A chord and air that start before the cut, so nothing stops at it.
  pad(at(AT.read + CONGRATS), peak - at(AT.read + CONGRATS), [0, 5, 7, 10], 0.055);
  whoosh(at(AT.wall) - 0.5, counted + 0.5, { rise: true, gain: 1 });
  bell(at(AT.wall), 10, 0.2);
  // The zip: two octaves, as fast as the number.
  let zip = 0;
  put(at(AT.wall), counted, (s) => {
    zip += (TAU * note(5) * 2 ** (2 * COUNT.climb(s / counted))) / RATE;
    return Math.tanh(1.4 * Math.sin(zip) + 0.5 * Math.sin(zip * 2)) * (0.4 + 0.6 * (s / counted)) * Math.min(1, s * 8) * Math.min(1, (counted - s) * 80);
  }, { gain: 0.13 });
  for (let f = 0; f < COUNT.done; f += 2) tock(at(AT.wall + f), 700 + 1400 * COUNT.climb(f / COUNT.done), 0.2);
  roll(at(AT.wall + 15), peak - 0.02, 8, 24, (t, p) => clap(t, 0.06 + 0.24 * p));
  // The embers crackle under the count, more and louder as they grow.
  const crackle = (t, len, gain) => {
    const h = hiss(0.6);
    put(t, len, (s) => h() * Math.exp((-s * 4.5) / len), { gain, pan: noise() * 0.6 });
  };
  for (let i = 0; i < 16; i++) {
    const p = Math.sqrt((i + Math.abs(noise())) / 16);
    crackle(at(AT.wall) + counted * p, 0.02, 0.06 + 0.2 * p);
  }

  // ---- 10,943: the hit that ends it, and a jackpot
  kick(peak, 0.8);
  boom(peak, 0.9);
  crash(peak, 0.5);
  [0, 5, 10, 12].forEach((s) => pluck(peak, s, { gain: 0.24, len: 1.2, bend: 3 }));
  [10, 12, 14, 15, 17, 19, 20].forEach((s, i) => bell(peak + i * 0.045, s, 0.15, 0.9));

  // ---- only the fire: it roars up, sweeps over the cut and dies down slowly
  const cut = at(AT.game);
  const drop = at(dropped);
  const swept = at(AT.game - SWEEP.before + 4); // loudest
  const embersOut = at(AT.game + JOKE.lead[1]);
  let low = 0;
  let mid = 0;
  put(peak, embersOut - peak, (s) => {
    const p = s / (swept - peak);
    const fade = p < 1 ? 0 : (s - (swept - peak)) / (embersOut - swept);
    // It gets duller as it gets quieter, like something moving away.
    low += 0.05 * (1 - 0.7 * fade) * (noise() - low);
    mid += 0.3 * (low - mid);
    return mid * 5 * (0.75 + 0.25 * Math.sin(s * 47)) * (p < 1 ? 0.25 + 0.75 * p ** 1.5 : (1 - fade) ** 1.7) * Math.min(1, s * 6);
  }, { gain: 0.8 });
  for (let i = 0; i < 40; i++) crackle(peak + Math.abs(noise()) * (swept - peak), 0.03, 0.15 + 0.25 * Math.abs(noise()));
  // Fewer and softer, on into the dark.
  for (let i = 0; i < 26; i++) {
    const p = (i / 26) ** 1.6;
    crackle(swept + p * (at(AT.game + JOKE.opens) - swept), 0.025, 0.24 * (1 - p) + 0.03);
  }
  // One for each colour that goes by, from side to side, each softer and longer.
  [0, 3.5, 7, 10.5].forEach((f, i) => whoosh(at(AT.game - SWEEP.before + f), 0.36 + 0.12 * i, { gain: 0.85 - 0.19 * i, pan: i % 2 ? 0.5 : -0.5 }));

  // ---- in the dark: two hits, three ticks and a roll
  // Two notes too close together, trembling faster and faster. They come up from
  // under the fire, and go as the light comes.
  let shiver = 0;
  put(swept, drop - swept, (s) => {
    const len = drop - swept;
    const p = s / len;
    shiver += (TAU * (4 + 9 * p)) / RATE;
    const tone = [73.4, 146.8, 155.6, 220].reduce((sum, f, i) => sum + Math.sin(TAU * f * s) / (i ? 1.6 : 1), 0);
    return Math.tanh(tone) * (0.75 + 0.25 * Math.sin(shiver)) * (0.3 + 0.7 * p) * Math.min(1, s / 0.9) ** 1.5 * Math.min(1, (len - s) * 5);
  }, { gain: 0.15 });
  JOKE.lead.forEach((f, i) => {
    kick(at(AT.game + f), 0.42 + 0.24 * i);
    boom(at(AT.game + f), 0.26 + 0.2 * i);
    pluck(at(AT.game + f), i, { gain: 0.24 + 0.06 * i, len: 0.8, dull: 0.9 });
  });
  JOKE.dots.forEach((f, i) => {
    tock(at(AT.game + f), 900 + 250 * i, 0.34);
    pluck(at(AT.game + f), 6 + i, { gain: 0.16, len: 0.3 });
  });
  roll(embersOut, at(AT.game + JOKE.opens), 8, 22, (t, p) => clap(t, 0.03 + 0.14 * p ** 1.5));
  // Air that is drawn in from the second hit on, and lets go right on the drop.
  const swell = hiss(0.35);
  put(embersOut, drop - embersOut, (s) => swell() * Math.exp((s - (drop - embersOut)) * 4.5) * Math.min(1, (drop - embersOut - s) * 200), { gain: 0.34 });
  whoosh(embersOut, drop - embersOut, { rise: true, gain: 0.8 });

  // ---- "a game!": the beat drops with the light
  boom(drop, 1);
  crash(drop, 0.5);
  clap(drop, 0.6);
  [0, 5, 7, 8, 10].forEach((s) => pluck(drop, s, { gain: 0.22, len: 1.4, bend: 3 }));
  [10, 12, 15, 20].forEach((s, i) => chip(drop + i * 0.07, s, i === 3 ? 0.4 : 0.08, 0.13));
  shadesOn(at(AT.game + JOKE.shades));

  // ---- a note on every tap; right answers climb
  let climb = 5;
  for (const [name, start] of Object.entries(AT))
    for (const tap of clips[name]?.taps ?? []) {
      const t = at(start + tap.frame);
      if (!tap.right) {
        buzzer(t, 0.26);
        climb = 5;
        continue;
      }
      // What it won: a run up for time, a chord for a life.
      if (tap.prize === "silver") [10, 12, 13, 15, 17].forEach((s, i) => bell(t + 0.05 + i * 0.05, s, 0.14, 0.8));
      if (tap.prize === "gold") {
        [5, 8, 10, 13, 15].forEach((s, i) => bell(t + i * 0.05, s, 0.17, 1.4));
        boom(t, 0.5);
      }
      if (name === "timed") pluck(t, climb++, { gain: 0.4, len: 0.5 });
      else bell(t, 15, 0.16, 0.6);
      tock(t, 1500, 0.24);
    }
  // Every new screen of the app.
  Object.values(AT)
    .filter((f) => f >= AT.timed && f <= AT.growth)
    .forEach((f, i) => whoosh(at(f) - 0.09, 0.26, { gain: 0.85, pan: i % 2 ? 0.4 : -0.4 }));
  for (let i = 0; i < 8; i++) pluck(at(AT.board + 18) + i * 0.08, 8 + i, { gain: 0.16, len: 0.4 });

  // ---- a month of it
  for (let i = 0; i < 12; i++) tock(at(AT.streak) + i * 0.088, 700 + i * 90, 0.18);
  boom(at(AT.streak + 32), 0.7);
  pad(at(AT.streak), at(AT.yourTurn - AT.streak), [5, 7, 10], 0.07);
  // Four notes a beat, climbing with the count; a chord where the lines cross,
  // and a bigger one when the count is done.
  for (let i = 0; i < 20; i++) bell(beat(AT.growth, i / 4), 4 + i, 0.06 + 0.002 * i, 0.6);
  const crossed = at(AT.growth + MONTH.passes);
  const tallied = at(AT.growth + MONTH.done);
  whoosh(crossed - 0.5, 0.5, { rise: true, gain: 0.6 });
  boom(crossed, 0.6);
  [10, 12, 15].forEach((s) => pluck(crossed, s, { gain: 0.2, len: 0.8 }));
  boom(tallied, 0.8);
  whoosh(tallied - 0.04, 0.7, { gain: 0.7 });
  [10, 13, 15, 17].forEach((s, i) => bell(tallied + i * 0.03, s, 0.16, 1.6));

  // ---- your turn
  boom(at(AT.yourTurn), 0.7);
  bell(at(AT.yourTurn), 10, 0.34, 3.4);
  bell(at(AT.yourTurn), 13, 0.18, 3.4);
  pad(at(AT.yourTurn), at(LENGTH - AT.yourTurn), [0, 5, 7], 0.08);
  whoosh(at(AT.yourTurn + 9), 0.4, { gain: 0.6 });
  tock(at(AT.yourTurn + 22), 900, 0.3);
  [[2, 10], [2.5, 12], [3, 13], [4, 12], [4.5, 10], [5, 9], [6, 10], [7, 12]].forEach(([b, s]) => pluck(beat(AT.yourTurn, b), s, { gain: 0.24, len: 1.3, bend: 2 }));
  // The wink: two quick ones up.
  [17, 20].forEach((s, i) => bell(at(AT.yourTurn + BYE.wink) + i * 0.07, s, 0.13, 0.7));
  kick(at(AT.yourTurn + BYE.shades), 0.5);
  shadesOn(at(AT.yourTurn + BYE.shades));
  whoosh(at(AT.again) - 0.05, 0.55, { gain: 0.8 });
  tock(beat(AT.again, 1), 1175, 0.35);

  // ---- mix
  const data = Buffer.alloc(44 + n * 4);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + n * 4, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 4, 28);
  data.writeUInt16LE(4, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const room = 1 - 0.25 * drums[i];
    data.writeInt16LE(Math.round(Math.tanh(left[i] * room * 0.9) * 32000), 44 + i * 4);
    data.writeInt16LE(Math.round(Math.tanh(right[i] * room * 0.9) * 32000), 46 + i * 4);
  }
  writeFileSync(path, data);
}

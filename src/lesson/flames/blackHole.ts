// The black hole that takes the place of the flame at 20 in a row, seen from the side:
// a disk of light goes around it, and light from behind it is bent over the top.

import { css, mixAll, type Rgb } from "../../fire/palette.ts";

export type Hole = {
  x: number;
  y: number;
  r: number;
  time: number;
  spin: number; // still to turn, forward
  beat: number; // 0 to 1
  gulp: number; // 0 to 1, right after an answer
  tail: number; // px the glitter behind it may be long
  colors: Rgb[];
  light: boolean; // on a white page
};
type G = CanvasRenderingContext2D;

const FULL = 2 * Math.PI;
const NIGHT: Rgb = [0.035, 0.024, 0.012];
const DARK = 0.58; // the dark middle, of r
const TILT = -0.2; // of the disk
const FLAT = 0.3; // how much of its height the disk keeps

const own = (i: number) => Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5) % 1;
const mix = (a: Rgb, b: Rgb, k: number) => mixAll([a], [b], k)[0];

// Strong in the middle, gone at `r`.
function glow(g: G, x: number, y: number, r: number, color: Rgb, alpha: number, half = 0.42): void {
  const soft = g.createRadialGradient(x, y, 0, x, y, r);
  soft.addColorStop(0, css(color, alpha));
  soft.addColorStop(0.45, css(color, alpha * half));
  soft.addColorStop(1, css(color, 0));
  g.fillStyle = soft;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}

// Under the bar.
export function drawShine(g: G, { x, y, r, beat, gulp, colors, light }: Hole): void {
  glow(g, x, y, r * (1.9 + 0.2 * beat + 0.5 * gulp), light ? colors[1] : colors[0], light ? 0.75 : 0.8);
}

// White-hot inside, gold outside, with brighter streaks that turn. Around (0, 0), as
// a whole ring or the half that starts at `from`.
function ringOfLight(g: G, inner: number, outer: number, turn: number, colors: Rgb[], from = 0, length = FULL): void {
  const ring = new Path2D();
  ring.arc(0, 0, outer, from, from + length);
  ring.arc(0, 0, inner, from + length, from, true);
  const heat = g.createRadialGradient(0, 0, inner, 0, 0, outer);
  heat.addColorStop(0, css(colors[4]));
  heat.addColorStop(0.22, css(colors[2]));
  heat.addColorStop(0.55, css(colors[1], 0.75));
  heat.addColorStop(1, css(colors[0], 0));
  g.fillStyle = heat;
  g.fill(ring);
  const streaks = g.createConicGradient(turn, 0, 0);
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * FULL;
    streaks.addColorStop(i / 24, css(colors[4], Math.max(0, 0.45 * Math.sin(a * 2) + 0.4 * Math.sin(a * 5 + 1))));
  }
  g.save();
  g.clip(ring);
  g.fillStyle = streaks;
  g.beginPath();
  g.arc(0, 0, inner + (outer - inner) * 0.62, 0, 7);
  g.fill();
  g.restore();
}

// A point of light with long thin rays.
function flare(g: G, x: number, y: number, size: number, { colors, light }: Hole): void {
  const ray = light ? mix(colors[0], colors[1], 0.3) : colors[4];
  for (const [across, up, alpha] of [[2, 0.075, 0.95], [0.065, 1.25, 0.85]]) {
    g.save();
    g.translate(x, y);
    g.scale(across * size, up * size);
    glow(g, 0, 0, 1, ray, alpha, 0.5);
    g.restore();
  }
  glow(g, x, y, size * 0.42, colors[2], 0.9);
  glow(g, x, y, size * 0.24, colors[4], 1);
}

export function drawHole(g: G, hole: Hole): void {
  const { x, y, r, time, spin, beat, gulp, light } = hole;
  const colors = light ? [hole.colors[0], mix(hole.colors[0], hole.colors[1], 0.35), hole.colors[1], hole.colors[3], hole.colors[4]] : hole.colors;
  const turn = time * 1.7 - spin * 2; // whole turns, so that adding one doesn't show
  glow(g, x, y, r * (light ? 1.08 : 1.25), NIGHT, light ? 0.8 : 0.95, 0.95); // or it is lost on the bright bar

  const disk = (from: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(TILT);
    g.scale(1, FLAT);
    ringOfLight(g, r * 0.72, r * 1.75, turn, colors, from, Math.PI);
    g.restore();
  };
  // The flare rests on the right. It goes around with the disk: the front first.
  const shine = () => {
    const speed = Math.min(1, spin / 2);
    for (let i = speed > 0.02 ? 9 : 0; i >= 0; i--) {
      const angle = -spin - i * 0.13 * speed;
      const px = Math.cos(angle) * r * 0.88;
      const py = Math.sin(angle) * r * 0.88 * FLAT;
      const at = [x + px * Math.cos(TILT) - py * Math.sin(TILT), y + px * Math.sin(TILT) + py * Math.cos(TILT)] as const;
      if (i) glow(g, ...at, r * 0.36 * (1 - i / 12), hole.colors[4], 0.6 * (1 - i / 10) * speed);
      else flare(g, ...at, r * (0.95 + 0.12 * beat + 0.35 * gulp), hole);
    }
  };
  const behind = Math.sin(-spin) < -0.001;

  disk(Math.PI);
  g.save();
  g.translate(x, y - r * 0.03);
  ringOfLight(g, r * DARK, r * 1.06, turn, colors);
  g.restore();
  if (behind) shine();
  g.fillStyle = css(NIGHT);
  g.strokeStyle = css(hole.colors[4]);
  g.lineWidth = 1.3;
  g.beginPath();
  g.arc(x, y, r * DARK, 0, 7);
  g.fill();
  g.stroke();
  disk(0);
  if (!behind) shine();
  glitter(g, hole);
}

// What it leaves behind, over the bar.
function glitter(g: G, { x, y, r, time, tail, colors, light }: Hole): void {
  const bright = light ? colors[0] : colors[4];
  for (let i = 0; i < 20; i++) {
    const k = (time * (0.24 + 0.16 * own(i)) + own(i + 20)) % 1;
    const px = x - r * 1.1 - k * Math.max(0, tail - r);
    const py = y + (own(i + 60) - 0.5) * (r + 4) * (1.9 - 0.5 * k) + 2 * Math.sin(time * 2 + i) + 5 * k * k;
    const alpha = Math.max(0, Math.sin(Math.PI * k)) ** 0.6;
    if (i % 4) glow(g, px, py, 2.4 + own(i), bright, alpha);
    else {
      const size = 3 + 2.4 * own(i + 5);
      g.fillStyle = css(bright, alpha);
      g.beginPath();
      for (let p = 0; p < 8; p++) {
        const angle = time + i + (p * Math.PI) / 4;
        const far = p % 2 ? size * 0.2 : size;
        g.lineTo(px + Math.cos(angle) * far, py + Math.sin(angle) * far);
      }
      g.fill();
    }
  }
}

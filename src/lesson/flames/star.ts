// The star that takes the place of the flame at 20 in a row. The bar is its tail.

import { css, mixAll, type Rgb } from "../../fire/palette.ts";

export type Star = {
  x: number;
  y: number;
  r: number;
  time: number;
  beat: number; // 0 to 1
  spin: number; // still to turn, forward
  gulp: number; // 0 to 1, right after an answer
  tail: number; // px it may be long
  colors: Rgb[];
  light: boolean; // on a white page
};
type Point = [number, number];
type G = CanvasRenderingContext2D;

const own = (i: number) => Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5) % 1;
const part = (n: number) => n - Math.floor(n);
const mix = (a: Rgb, b: Rgb, k: number) => mixAll([a], [b], k)[0];

// Out and in by turns, clockwise from the top.
function points(n: number, outer: number, inner: number, turn: number, x: number, y: number): Point[] {
  return Array.from({ length: n * 2 }, (_, i) => {
    const angle = turn - Math.PI / 2 + (i * Math.PI) / n;
    const far = i % 2 ? inner : outer;
    return [x + Math.cos(angle) * far, y + Math.sin(angle) * far];
  });
}
// It leans forward and rocks a little.
const corners = ({ x, y, r, time, spin }: Star) => points(5, r, r * 0.5, 0.3 + 0.1 * Math.sin(time * 2.1) - spin, x, y);

function outlined(all: Point[]): Path2D {
  const path = new Path2D();
  for (const point of all) path.lineTo(...point);
  path.closePath();
  return path;
}
export const starPath = (star: Star): Path2D => outlined(corners(star));

function glow(g: G, x: number, y: number, r: number, color: Rgb, alpha: number): void {
  const soft = g.createRadialGradient(x, y, 0, x, y, r);
  soft.addColorStop(0, css(color, alpha));
  soft.addColorStop(0.45, css(color, alpha * 0.42));
  soft.addColorStop(1, css(color, 0));
  g.fillStyle = soft;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}

// Under the bar: its shine, and the light that streams off it.
export function drawTail(g: G, star: Star): void {
  const { x, y, r, time, beat, gulp, tail, colors, light } = star;
  glow(g, x, y, r * (1.9 + 0.2 * beat + 0.5 * gulp), light ? colors[1] : colors[0], light ? 0.75 : 0.8);
  // Thin streaks beside the bar, pointed at both ends.
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const from = x - r * (0.15 + 0.75 * own(i + 7));
    const long = Math.min(Math.max(4, tail - 10 - (x - from)), (52 + 58 * own(i + 3)) * (0.9 + 0.1 * Math.sin(time * 3 + i)));
    const at = y + side * (r * (0.56 + 0.13 * (i >> 1)) + 0.8 * Math.sin(time * 2.6 + i * 2));
    const end: Point = [from - long, at - side * r * 0.12];
    const wide = 1 + 0.7 * own(i + 11);
    const streak = g.createLinearGradient(from, 0, end[0], 0);
    streak.addColorStop(0, css(light ? colors[0] : colors[4], 0));
    streak.addColorStop(0.16, css(light ? colors[0] : colors[4], 0.9));
    streak.addColorStop(0.5, css(light ? colors[0] : colors[2], 0.5));
    streak.addColorStop(1, css(colors[1], 0));
    g.fillStyle = streak;
    g.beginPath();
    g.moveTo(from, at);
    g.quadraticCurveTo(from - long * 0.2, at - wide, ...end);
    g.quadraticCurveTo(from - long * 0.2, at + wide, from, at);
    g.fill();
  }
}

export function drawStar(g: G, star: Star): void {
  const { x, y, r, time, tail, colors, light } = star;
  // Cut like a stone: each point has a light and a dark side.
  const edge = corners(star);
  g.lineWidth = 0.5;
  g.lineJoin = "round";
  edge.forEach((from, i) => {
    const to = edge[(i + 1) % edge.length];
    const facing = Math.atan2((from[1] + to[1]) / 2 - y, (from[0] + to[0]) / 2 - x);
    const lit = 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(facing + 2.2)); // from the top left
    const side = outlined([[x, y], from, to]);
    g.fillStyle = g.strokeStyle = css(i % 2 ? mix(colors[0], colors[1], lit) : mix(colors[1], colors[4], lit));
    g.fill(side);
    g.stroke(side);
  });
  glow(g, x, y, r * 0.55, colors[4], 0.9);
  // A gleam goes over it now and then.
  const gleamAt = x - r + (part(time * 0.33) * 2.6 - 0.6) * 2 * r;
  if (Math.abs(gleamAt - x) < r + 8) {
    const gleam = g.createLinearGradient(gleamAt - 8, y - 4, gleamAt + 8, y + 4);
    gleam.addColorStop(0, css(colors[4], 0));
    gleam.addColorStop(0.5, css(colors[4], 0.95));
    gleam.addColorStop(1, css(colors[4], 0));
    g.fillStyle = gleam;
    g.fill(outlined(edge));
  }
  // Glitter that it leaves behind.
  const bright = light ? colors[0] : colors[4];
  for (let i = 0; i < 20; i++) {
    const k = part(time * (0.24 + 0.16 * own(i)) + own(i + 20));
    const px = x - 8 - k * tail;
    const py = y + (own(i + 60) - 0.5) * (r + 4) * (1.9 - 0.5 * k) + 2 * Math.sin(time * 2 + i) + 5 * k * k;
    const alpha = Math.max(0, Math.sin(Math.PI * k)) ** 0.6;
    if (i % 4) glow(g, px, py, 2.4 + own(i), bright, alpha);
    else {
      const size = 3 + 2.4 * own(i + 5);
      g.fillStyle = css(bright, alpha);
      g.fill(outlined(points(4, size, size * 0.2, time + i, px, py)));
    }
  }
}

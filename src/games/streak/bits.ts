// Sparks, smoke, and the light that runs along the outline.

import { css, type Rgb } from "../../fire/palette.ts";

export type Bit = { smoke: boolean; x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; color: number };

const SMOKE: Rgb = [0.53, 0.5, 0.48];

export const sparksFrom = (x: number, y: number): Bit[] =>
  Array.from({ length: 26 }, () => {
    const angle = -Math.PI * (0.08 + 0.84 * Math.random());
    const speed = 170 * (0.35 + Math.random() * 0.75);
    return { smoke: false, x: x + (Math.random() - 0.5) * 50, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life: 0.45 + Math.random() * 0.6, size: 1 + Math.random() * 1.6, color: 1 + Math.floor(Math.random() * 4) };
  });

export const smokeAt = (x: number, y: number): Bit => ({
  smoke: true, x, y, vx: (Math.random() - 0.5) * 16, vy: -14 - Math.random() * 26, age: 0, life: 0.8 + Math.random() * 0.8, size: 4 + Math.random() * 7, color: 0,
});

export function moveBits(bits: Bit[], dt: number): Bit[] {
  for (const b of bits) {
    b.age += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (!b.smoke) b.vy += 330 * dt;
  }
  return bits.filter((b) => b.age < b.life);
}

const dot = (g: CanvasRenderingContext2D, x: number, y: number, size: number) => {
  g.beginPath();
  g.arc(x, y, size, 0, 7);
  g.fill();
};

export function drawBits(g: CanvasRenderingContext2D, bits: Bit[], fire: Rgb[]): void {
  for (const b of bits) {
    const k = b.age / b.life;
    const size = b.size * (b.smoke ? 1.4 + k * 2.2 : 1 - k * 0.5);
    if (b.smoke) {
      const soft = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, size);
      soft.addColorStop(0, css(SMOKE, 0.5 * (1 - k)));
      soft.addColorStop(1, css(SMOKE, 0));
      g.fillStyle = soft;
    } else g.fillStyle = css(fire[b.color], 1 - k * k);
    dot(g, b.x, b.y, size);
  }
}

const scatter = (i: number) => Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5) % 1;
const CORNER = 12; // px: the points go straight on there, but the outline is round

// Points of light that drift around a box of w by h.
export function twinkle(g: CanvasRenderingContext2D, room: number, w: number, h: number, time: number, apart: number, strength: number): void {
  const around = 2 * (w + h);
  for (let i = 0; i < Math.round(around / apart); i++) {
    const own = scatter(i); // the same every frame
    const own2 = scatter(i + 0.5);
    const s = ((own + (time * (9 + 20 * own2)) / around) % 1) * around;
    const [x, y] = s < w ? [s, 0] : s < w + h ? [w, s - w] : s < 2 * w + h ? [2 * w + h - s, h] : [0, around - s];
    if (Math.min(x, w - x) < CORNER && Math.min(y, h - y) < CORNER) continue;
    const light = (0.15 + 0.85 * Math.max(0, Math.sin(time * (2 + 2.5 * own) + i * 2.4)) ** 2) * strength;
    const size = 0.7 + 0.8 * ((i * 0.37) % 1);
    for (const [grow, alpha] of [[2.8, 0.22], [1, 0.95]]) {
      g.fillStyle = css([1, 1, 1], alpha * light);
      dot(g, room + x, room + y, size * grow);
    }
  }
}

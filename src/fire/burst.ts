// What flies, once, when a streak gets to the beam (15): straight streaks of light.
// And to white gold (20): stardust that rises. Over the whole screen, as the canvases
// of the bar and the card would cut it off.

import { lessMotion } from "../tap/lessMotion.ts";
import { css, readPalette, type Rgb } from "./palette.ts";

type Piece = {
  look: "streak" | "dust" | "star" | "ring";
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  age: number; // below 0: not yet
  life: number;
  size: number;
  color: Rgb;
  own: number; // 0 to 1
  gone: number; // px it has flown
};
export type From = {
  x: number; // on the screen
  y: number;
  along: number; // px to the left of it that the dust rises from
  free: number; // px around it that the streaks leave free, to read a number there
};

const FULL = Math.PI * 2;
const between = (a: number, b: number) => a + Math.random() * (b - a);
const oneOf = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

let canvas: HTMLCanvasElement | null = null;
let pieces: Piece[] = [];
let white: Rgb | null = null; // null on a white page, where it can't be seen

export function burst(stage: number, from: From): void {
  if (stage < 3 || lessMotion()) return;
  const { beam, star } = readPalette();
  const light = document.documentElement.dataset.theme === "light";
  white = light ? null : [1, 1, 1];
  pieces.push(
    ...(stage === 3
      ? streaks(from, light ? [beam[1], beam[2], beam[5]] : [beam[2], beam[3], beam[4], beam[5]], beam[2])
      : stardust(from, light ? [star[0], star[0], star[1]] : [star[1], star[2], star[3], star[4]])),
  );
  if (!canvas) start();
}

const piece = (look: Piece["look"], x: number, y: number, color: Rgb, more: Partial<Piece>): Piece =>
  ({ look, x, y, color, vx: 0, vy: 0, drag: 0, age: 0, life: 1, size: 1, own: Math.random(), gone: 0, ...more });

// Fast at first, then they slow down and thin out.
function streaks({ x, y, free }: From, colors: Rgb[], ring: Rgb): Piece[] {
  const fly = (look: Piece["look"], angle: number, speed: number, more: Partial<Piece>) =>
    piece(look, x + Math.cos(angle) * free * 1.5, y + Math.sin(angle) * free, oneOf(colors), { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, ...more });
  return [
    ...Array.from({ length: 22 }, (_, i) =>
      fly("streak", (i / 22) * FULL + between(-0.14, 0.14), between(230, 560), { drag: 3.9, life: between(0.6, 1.1), size: between(1.8, 3.2), age: -between(0, 0.06) }),
    ),
    ...Array.from({ length: 14 }, () => fly("dust", between(0, FULL), between(30, 150), { drag: 2.4, life: between(0.7, 1.3), size: between(0.8, 1.6) })),
    piece("ring", x, y, ring, { life: 0.55, size: 74 }),
  ];
}

function stardust({ x, y, along }: From, colors: Rgb[]): Piece[] {
  const wide = Math.max(130, along + 24); // past a bar that is still short
  const across = () => x - along + Math.random() * wide;
  return [
    ...Array.from({ length: 58 }, () =>
      piece("dust", across(), y + between(-6, 6), oneOf(colors), { vx: between(-9, 9), vy: -between(28, 92), drag: 0.7, life: between(1, 2.1), size: between(0.9, 2.1), age: -between(0, 0.45) }),
    ),
    ...Array.from({ length: 7 }, () =>
      piece("star", across(), y - between(0, 8), oneOf(colors), { vy: -between(26, 62), drag: 0.8, life: between(1, 1.6), size: between(5, 9), age: -between(0.05, 0.6) }),
    ),
  ];
}

function start(): void {
  const on = document.createElement("canvas");
  on.setAttribute("aria-hidden", "true");
  on.className = "pointer-events-none fixed inset-0 z-40 h-full w-full";
  document.body.append(on);
  canvas = on;
  let last = performance.now();
  requestAnimationFrame(function tick(now) {
    move(Math.min(0.05, Math.max(0, now - last) / 1000));
    last = now;
    draw(on);
    if (pieces.length) return void requestAnimationFrame(tick);
    on.remove();
    canvas = null;
  });
}

function move(dt: number): void {
  for (const p of pieces) {
    p.age += dt;
    if (p.age < 0) continue;
    const slower = Math.exp(-p.drag * dt);
    p.vx *= slower;
    p.vy *= slower;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.gone += Math.hypot(p.vx, p.vy) * dt;
  }
  pieces = pieces.filter((p) => p.age < p.life);
}

function draw(on: HTMLCanvasElement): void {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = Math.round(on.clientWidth * dpr);
  const h = Math.round(on.clientHeight * dpr);
  if (on.width !== w || on.height !== h) {
    on.width = w;
    on.height = h;
  }
  const g = on.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, on.clientWidth, on.clientHeight);
  g.lineCap = "round";
  for (const p of pieces) if (p.age >= 0) DRAW[p.look](g, p, p.age / p.life);
}

function dot(g: CanvasRenderingContext2D, x: number, y: number, size: number, color: Rgb, alpha: number): void {
  g.fillStyle = css(color, alpha);
  g.beginPath();
  g.arc(x, y, size, 0, 7);
  g.fill();
}

// `k`: how much of its life is over, 0 to 1.
const DRAW: Record<Piece["look"], (g: CanvasRenderingContext2D, p: Piece, k: number) => void> = {
  streak(g, p, k) {
    const speed = Math.hypot(p.vx, p.vy) || 1;
    const long = Math.min(52, 7 + speed * 0.11, p.gone);
    const tail = [p.x - (p.vx / speed) * long, p.y - (p.vy / speed) * long] as const;
    const fade = 1 - k * k;
    for (const [wide, alpha] of [[3.2, 0.24], [1, 1]]) {
      const line = g.createLinearGradient(...tail, p.x, p.y);
      line.addColorStop(0, css(p.color, 0));
      line.addColorStop(1, css(p.color, alpha * fade));
      g.strokeStyle = line;
      g.lineWidth = p.size * wide * (1 - k * 0.45);
      g.beginPath();
      g.moveTo(...tail);
      g.lineTo(p.x, p.y);
      g.stroke();
    }
    if (white) dot(g, p.x, p.y, p.size * 0.62 * (1 - k * 0.4), white, fade);
  },
  dust(g, p, k) {
    const x = p.x + Math.sin(p.age * 2.6 + p.own * 9) * 3;
    const alpha = (1 - k * k) * (0.45 + 0.55 * Math.sin(p.age * (7 + 5 * p.own) + p.own * 9) ** 2);
    dot(g, x, p.y, p.size * 2.6, p.color, 0.2 * alpha);
    dot(g, x, p.y, p.size, white && p.own > 0.5 ? white : p.color, alpha);
  },
  // Four points; it opens and closes.
  star(g, p, k) {
    const size = p.size * Math.max(0, Math.sin(Math.PI * k)) ** 0.6;
    const at = (turn: number, far: number) => [Math.cos(turn) * far, Math.sin(turn) * far] as const;
    g.save();
    g.translate(p.x, p.y);
    g.rotate((p.own - 0.5) * 0.7 + k * 0.7);
    g.fillStyle = css(p.color, 1 - k ** 3);
    g.beginPath();
    g.moveTo(size, 0);
    for (let i = 0; i < 4; i++) g.quadraticCurveTo(...at(((i + 0.5) * FULL) / 4, size * 0.14), ...at(((i + 1) * FULL) / 4, size));
    g.fill();
    g.restore();
  },
  ring(g, p, k) {
    g.strokeStyle = css(p.color, 0.55 * (1 - k));
    g.lineWidth = 2.4 * (1 - k) + 0.3;
    g.beginPath();
    g.arc(p.x, p.y, p.size * (1 - (1 - k) ** 3), 0, 7);
    g.stroke();
  },
};

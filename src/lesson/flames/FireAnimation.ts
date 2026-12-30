// The fire on a lesson's progress bar, on a canvas that covers the bar with ROOM
// around it. It lives longer than the canvas: every exercise draws its own header,
// and the fire goes on in the next one where it was.

import { burst } from "../../fire/burst.ts";
import { flamePath } from "../../fire/flame.ts";
import { css, mixAll, readPalette, type Palette, type Rgb } from "../../fire/palette.ts";
import { stageOf } from "../../fire/stages.ts";
import { lessMotion } from "../../tap/lessMotion.ts";
import { drawHole, drawShine, type Hole } from "./blackHole.ts";
import { drawInside, WAVES } from "./shader.ts";

export const ROOM = { side: 16, below: 44 }; // px, below: from the middle of the bar

type Bit = { kind: "spark" | "smoke"; x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; color: number };

const HEIGHTS = [4, 4, 5, 5, 5]; // of the bar, by stage
const ROUND = 10 / 32; // of the flame's height: from its foot to the middle of its round part
const FULL = 2 * Math.PI;
const HOLE = 9; // px, the radius of its ring of light
const LINE = 0.45; // how thick the outline and its glow are
const SHRINK = 0.13; // seconds that one draws together before the other springs out of it
const CALM = 0.45; // how fast it moves while you think
const CALM_AFTER = 2; // seconds

const scatter = (i: number) => Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5) % 1;

const flameHeight = (row: number) => {
  const stage = stageOf(row);
  return stage === 0 ? 0 : stage === 1 ? 14.5 + (row - 5) * 1.4 : stage === 2 ? 20.5 + (row - 10) * 0.3 : 22;
};

export class FireAnimation {
  private canvas: HTMLCanvasElement | null = null;
  private lesson: string | null = null;
  private palette!: Palette;
  private frame = 0;
  private last = 0;
  private skipped = false;
  private row = 0;
  private share = 0; // of the bar that is filled
  private time = Math.random() * 50;
  private clock = 0; // real seconds
  private answeredAt = -99;
  private bits: Bit[] = [];
  // Each moves toward where it should be.
  private filled = 0;
  private height = HEIGHTS[0];
  private flame = 0;
  private warm = 0; // the plain bar: sage, or the orange of the flame
  private burning = 0;
  private front = 0;
  private beam = 0;
  private star = 0; // how white gold the colors are
  private flash = 0;
  private surge = 0; // of the outline
  private gulp = 0;
  private isHole = false; // at the end of the bar, instead of the flame
  private turned = 9; // seconds since that changed
  private spin = 0; // that the light still has to go around the black hole
  private pace = 1;

  attach(canvas: HTMLCanvasElement, lesson: string): void {
    if (lesson !== this.lesson) this.row = -1; // not grown here: set() starts at once where it is
    this.lesson = lesson;
    this.canvas = canvas;
    this.palette = readPalette();
  }

  detach(canvas: HTMLCanvasElement): void {
    if (canvas !== this.canvas) return;
    this.canvas = null;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  // Returns whether it grew.
  set(row: number, share: number): boolean {
    const before = this.row;
    if (this.isOut()) this.filled = this.width * this.share; // stood still, so a flame starts at the end of the bar
    if (row > before || share > this.share) this.spin += FULL;
    this.row = row;
    this.share = share;
    if (before < 0 || lessMotion()) {
      this.bits = [];
      this.settle();
    } else if (row !== before) this.react(before);
    if (!this.frame) this.start();
    return before >= 0 && row > before && row >= 5;
  }

  // What flies over the whole screen when it gets to a new stage.
  private burst(stage: number): void {
    if (!this.canvas) return;
    const { left, bottom } = this.canvas.getBoundingClientRect();
    burst(stage, { x: left + ROOM.side + this.filled, y: bottom - ROOM.below, along: this.filled, free: 6 });
  }

  private get beat() {
    return lessMotion() ? 0.6 : 0.5 + 0.5 * Math.sin(this.clock * 4.4);
  }
  private get width() {
    return (this.canvas?.clientWidth ?? 0) - 2 * ROOM.side;
  }
  private turn(): void {
    if (this.isHole === (stageOf(this.row) === 4)) return;
    this.isHole = !this.isHole;
    this.turned = 0;
    this.spin += FULL;
  }

  // Bar and flame are both centered on the thin line of the rest of the bar.
  private get middle() {
    return (this.canvas?.clientHeight ?? 0) - ROOM.below;
  }
  private get bottom() {
    return this.middle + this.height / 2;
  }

  private react(before: number): void {
    const { row } = this;
    this.answeredAt = this.clock;
    const tip = ROOM.side + this.filled;
    if (row > before && row >= 5) {
      this.gulp = 1;
      this.turn();
      if (stageOf(row) > stageOf(before)) {
        this.flash = 1;
        this.surge = 1;
        if (stageOf(before) < 2) this.front = this.filled;
        // From the beam on nothing leaves the outline, but for the burst.
        if (stageOf(row) < 3) this.throwSparks(tip, this.middle - 6);
        else this.burst(stageOf(row));
      }
    } else if (row < before && stageOf(before) > 0) this.smoke(row === 0, stageOf(before) > 1);
  }

  private settle(): void {
    const stage = stageOf(this.row);
    this.filled = this.width * this.share;
    this.height = HEIGHTS[stage];
    this.flame = flameHeight(this.row);
    this.warm = stage >= 1 ? 1 : 0;
    this.burning = stage >= 2 ? 1 : 0;
    this.front = -20;
    this.beam = stage >= 3 ? 1 : 0;
    this.star = stage >= 4 ? 1 : 0;
    this.flash = this.surge = this.gulp = 0;
    this.isHole = stage >= 4;
    this.spin = 0;
    this.turned = 9;
  }

  private throwSparks(x: number, y: number): void {
    for (let i = 0; i < 22; i++) {
      const angle = -Math.PI * (0.08 + 0.84 * Math.random());
      const speed = 170 * (0.35 + Math.random() * 0.75);
      this.bits.push({ kind: "spark", x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life: 0.45 + Math.random() * 0.6, size: 1 + Math.random() * 1.6, color: 1 + Math.floor(Math.random() * 4) });
    }
  }

  // Out: from all that burned. Else a little, off the top of the flame.
  private smoke(out: boolean, wholeBar: boolean): void {
    for (let i = 0; i < (out ? 34 : 6); i++)
      this.bits.push({ kind: "smoke", x: ROOM.side + (out && wholeBar ? Math.random() * this.filled : this.filled + (Math.random() - 0.5) * 12), y: this.middle - (out ? 0 : this.flame * 0.55), vx: (Math.random() - 0.5) * 16, vy: -18 - Math.random() * 34, age: 0, life: 0.9 + Math.random() * 0.9, size: 4 + Math.random() * 7, color: 0 });
  }

  private start(): void {
    if (!this.canvas) return;
    if (lessMotion()) return this.draw();
    this.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      // Half the frames will do while it is calm.
      this.skipped = this.pace < 0.6 && this.spin < 0.05 && !this.bits.length && !this.skipped;
      if (!this.skipped) {
        this.last = now;
        this.step(dt);
        this.draw();
      }
      this.frame = this.isOut() ? 0 : requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  private isOut(): boolean {
    return this.row < 5 && this.flame < 0.5 && this.burning < 0.01 && !this.bits.length;
  }

  private step(dt: number): void {
    const stage = stageOf(this.row);
    const toward = (now: number, to: number, speed: number) => now + (to - now) * (1 - Math.exp(-dt * speed));
    this.clock += dt;
    this.turned += dt;
    if (this.clock - this.answeredAt > 0.6) this.turn(); // back to a flame, a little after a miss
    this.pace = toward(this.pace, this.clock - this.answeredAt < CALM_AFTER ? 1.15 : CALM, 2.2);
    this.time += dt * this.pace;
    this.filled = toward(this.filled, this.width * this.share, 7);
    this.height = toward(this.height, HEIGHTS[stage], 8);
    this.flame = toward(this.flame, flameHeight(this.row) * (1 + this.gulp * (stage > 1 ? 0.18 : 0.35)), 9);
    this.warm = toward(this.warm, stage >= 1 ? 1 : 0, 9);
    this.burning = toward(this.burning, stage >= 2 ? 1 : 0, stage >= 2 ? 14 : 4);
    this.beam = toward(this.beam, stage >= 3 ? 1 : 0, 4);
    this.star = toward(this.star, stage >= 4 ? 1 : 0, 3);
    this.gulp = toward(this.gulp, 0, 6);
    this.spin = toward(this.spin, 0, 2.2);
    this.flash = toward(this.flash, 0, 5);
    this.surge = toward(this.surge, 0, 2.2);
    if (stage >= 2) this.front = Math.max(-20, this.front - dt * this.width * 1.1);
    for (const b of this.bits) {
      b.age += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.kind === "spark") b.vy += 330 * dt;
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
  }

  private draw(): void {
    const { canvas, time: t, palette } = this;
    if (!canvas) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const g = canvas.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    if (this.isOut()) return;

    const x = ROOM.side;
    const y = this.bottom;
    const { burning, beam } = this;
    const base = mixAll([palette.sage], [palette.fire[2]], this.warm)[0];
    const colors = mixAll(mixAll(palette.fire, palette.beam, beam), palette.star, this.star);

    // It leaps when a wave of fire or light reaches the end of the bar.
    const wave = (((t * WAVES.speed - this.filled / WAVES.apart) % 1) + 1) % 1;
    const light = (((t * 0.55 - this.filled / 190) % 1) + 1) % 1;
    const leap = burning * (1 - beam) * 0.2 * Math.exp(-(((wave - 0.18) / 0.13) ** 2)) + beam * 0.16 * Math.exp(-(((light - 0.18) / 0.12) ** 2));
    const leaving = this.turned < SHRINK;
    const k = Math.min(1, (this.turned - SHRINK) / 0.5) - 1;
    const scale = leaving ? 1 - 0.75 * (this.turned / SHRINK) ** 2 : 1 + 2.9 * k ** 3 + 1.9 * k ** 2; // springs a little too far
    const hole = this.isHole !== leaving ? this.holeNow(scale, colors) : null;
    const tall = hole ? 0 : this.flame * (1 + leap) * scale;
    const foot = [x + this.filled - 3, this.middle + this.flame * scale * ROUND] as const;
    const wild = 0.45 + 0.5 * this.pace;
    const flame = tall > 3 ? flamePath("outer", ...foot, tall, t, wild) : null;

    if (hole) drawShine(g, hole);
    if (this.beam > 0.02) this.outline(g, flame, hole, colors);
    const drawn = drawInside(g, x, y, dpr, { time: t % 600, filled: this.filled, height: this.height, burning, front: this.front, beam, flash: this.flash * 0.85, base, colors });
    if (!drawn) {
      g.fillStyle = css(burning > 0.5 ? colors[2] : base);
      g.beginPath();
      g.roundRect(x, y - this.height, this.filled, this.height, this.height / 2);
      g.fill();
    }
    if (burning > 0.05) this.sparkles(g, burning, beam, this.star);
    if (hole) drawHole(g, hole);
    if (flame) {
      if (beam > 0.02) this.line(g, flame, colors); // again, as the bar covers its left side
      const outer = g.createLinearGradient(0, foot[1], 0, foot[1] - tall);
      outer.addColorStop(0, css(colors[2]));
      outer.addColorStop(0.45, css(colors[1]));
      g.fillStyle = outer;
      g.fill(flame);
      const core = g.createLinearGradient(0, foot[1], 0, foot[1] - tall * 0.6);
      core.addColorStop(0, css(colors[4]));
      core.addColorStop(1, css(colors[3]));
      g.fillStyle = core;
      g.fill(flamePath("core", ...foot, tall, t * 1.15, wild));
    }
    for (const b of this.bits) {
      const k = b.age / b.life;
      const smoke = b.kind === "smoke";
      const size = b.size * (smoke ? 1.4 + k * 2.2 : 1 - k * 0.5);
      if (smoke) {
        const soft = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, size);
        soft.addColorStop(0, css([0.53, 0.5, 0.48], 0.5 * (1 - k)));
        soft.addColorStop(1, css([0.53, 0.5, 0.48], 0));
        g.fillStyle = soft;
      } else g.fillStyle = css(palette.fire[b.color], 1 - k * k);
      g.beginPath();
      g.arc(b.x, b.y, size, 0, 7);
      g.fill();
    }
  }

  // It goes out with the fire.
  private holeNow(scale: number, colors: Rgb[]): Hole {
    const r = HOLE * scale * (1 + 0.16 * this.gulp) * Math.min(1, this.flame / 16);
    const light = document.documentElement.dataset.theme === "light";
    return { x: ROOM.side + Math.max(6, this.filled - 3), y: this.middle, r: Math.max(0.1, r), time: this.time, beat: this.beat, spin: this.spin, gulp: this.gulp, tail: Math.min(120, this.filled + 14), colors, light };
  }

  // One line around the bar and its flame, that beats. The black hole only has the glow.
  private outline(g: CanvasRenderingContext2D, flame: Path2D | null, hole: Hole | null, colors: Palette["fire"]): void {
    const lined = new Path2D();
    lined.roundRect(ROOM.side, this.bottom - this.height, this.filled, this.height, this.height / 2);
    if (flame) lined.addPath(flame);
    const around = new Path2D(lined);
    if (hole) {
      around.moveTo(hole.x + hole.r * 0.8, hole.y);
      around.arc(hole.x, hole.y, hole.r * 0.8, 0, FULL);
    }
    const { beat } = this;
    g.lineJoin = "round";
    for (let i = 12; i > 0; i--) {
      g.strokeStyle = css(colors[1], this.beam * (0.028 + 0.06 * beat) * (1.5 - i / 12));
      g.lineWidth = LINE * (4 + i * (0.9 + 0.9 * beat) * (1 + this.surge * 1.6));
      g.stroke(around);
    }
    this.line(g, lined, colors);
  }

  private line(g: CanvasRenderingContext2D, path: Path2D, colors: Palette["fire"]): void {
    g.lineJoin = "round";
    g.strokeStyle = css(mixAll([colors[2]], [colors[3]], this.beat)[0], Math.min(1, this.beam * 1.2));
    g.lineWidth = LINE * (3.6 + 2.2 * this.beat);
    g.stroke(path);
  }

  // Specks of light that drift along inside the bar.
  private sparkles(g: CanvasRenderingContext2D, burning: number, beam: number, star: number): void {
    const count = Math.round((this.filled / 13) * (0.5 + 0.5 * beam + star * 0.7));
    g.save();
    g.beginPath();
    g.roundRect(ROOM.side, this.bottom - this.height, this.filled, this.height, this.height / 2);
    g.clip();
    for (let i = 0; i < count; i++) {
      const own = scatter(i); // the same every frame
      const own2 = scatter(i + 0.5);
      const along = (own + (this.time * (9 + 26 * own2)) / Math.max(60, this.filled)) % 1;
      const px = ROOM.side + along * this.filled;
      const py = this.bottom - this.height * (0.16 + 0.68 * own2) + Math.sin(this.time * 1.7 + i) * 0.8;
      const twinkle = 0.35 + 0.65 * Math.max(0, Math.sin(this.time * (2 + 2.5 * own) + i * 2.4)) ** 2;
      const size = 0.55 + 0.75 * ((i * 0.37) % 1);
      for (const [grow, alpha] of [[2.7, 0.2], [1, 0.95]]) {
        g.fillStyle = css([1, 1, 1], alpha * twinkle * burning);
        g.beginPath();
        g.arc(px, py, size * grow, 0, 7);
        g.fill();
      }
    }
    g.restore();
  }
}

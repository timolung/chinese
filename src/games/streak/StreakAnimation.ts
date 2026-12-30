// Right answers in a row in a game: the number burns from 5. At 10 fire races
// around the card and stays, at 15 a beam takes its place, at 20 white gold. It
// lives longer than its canvases, as a card can be a new one for every question.
//
// Never let it flash: a right answer is one soft swell, and the beat has its own
// steady clock. Tied to the pace, which jumps with every answer, it was a strobe.

import { burst } from "../../fire/burst.ts";
import { flamePath } from "../../fire/flame.ts";
import { css, readPalette, type Palette, type Rgb } from "../../fire/palette.ts";
import { stageOf } from "../../fire/stages.ts";
import { lessMotion } from "../../tap/lessMotion.ts";
import { drawBits, moveBits, smokeAt, sparksFrom, twinkle, type Bit } from "./bits.ts";
import { clear, drawFire } from "./shader.ts";

export const ROOM = 30; // px around the card
export const NUMBER_ROOM = 16; // px around the number

const RADIUS = 16; // of the card, rounded-lg
const NUMBER_AT = 46; // px from the card's right edge to the middle of the number
const RACE = 0.6; // seconds, once around
const CALM = 0.45; // how fast it moves while you think
const CALM_AFTER = 2; // seconds
const BOUNCE = "cubic-bezier(0.2, 1.6, 0.4, 1)";

type Canvas = HTMLCanvasElement | null;

export class StreakAnimation {
  private card: Canvas = null;
  private number: Canvas = null;
  private palette!: Palette;
  private frame = 0;
  private last = 0;
  private skipped = false;
  private row = -1; // not in a game yet
  private stage = 0; // stays for a moment after a miss, to fade
  private from = 0; // the stage that the race replaces
  private race = 1; // 0 to 1
  private time = 20;
  private clock = 0; // real seconds
  private answeredAt = -99;
  private bits: Bit[] = [];
  // Each moves toward where it should be.
  private on = 0;
  private hold = 0;
  private swell = 0; // the pulse of a right answer
  private flash = 0;
  private gulp = 0; // of the flame
  private pace = 1;

  // Returns the row before, or -1 at the start of a game.
  set(row: number, card: Canvas, number: Canvas): number {
    const before = this.row;
    const fresh = !this.card && !this.number;
    this.row = row;
    this.card = card;
    this.number = number;
    this.palette = readPalette();
    if (before < 0 || lessMotion()) this.settle();
    else if (row > before && row >= 5) this.grow(before);
    else if (row < before) this.goOut(before);
    // New canvases are empty: draw before they are seen.
    if (fresh || lessMotion()) this.draw();
    if (!lessMotion() && !this.frame && !this.isOut()) this.start();
    return before;
  }

  // Unless the next question brings new canvases at once, the game is over.
  leave(): void {
    this.card = this.number = null;
    queueMicrotask(() => {
      if (this.card || this.number) return;
      this.row = -1;
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    });
  }

  private settle(): void {
    this.stage = stageOf(this.row);
    this.race = 1;
    this.from = 0;
    this.on = this.stage > 1 ? 1 : 0;
    this.hold = this.swell = this.flash = this.gulp = 0;
    this.bits = [];
  }

  private grow(before: number): void {
    const stage = stageOf(this.row);
    const reached = stage > stageOf(before);
    this.answeredAt = this.clock;
    this.gulp = 1;
    this.bump(reached ? 1.4 : 1.15);
    if (!reached) this.hold = 1;
    else {
      this.from = stage > 2 ? stage - 1 : 0;
      this.stage = stage;
      if (stage === 1) this.sparks();
      else {
        this.race = 0;
        this.on = 1;
      }
    }
  }

  private goOut(before: number): void {
    this.answeredAt = this.clock;
    this.race = 1;
    if (!this.card || before < 5) return;
    const [w, h] = this.size(this.card);
    if (before < 10) for (let i = 0; i < 16; i++) this.bits.push(smokeAt(ROOM + w - 20 - Math.random() * 50, ROOM));
    else
      for (let i = 0; i < 40; i++)
        this.bits.push(Math.random() < 0.6 ? smokeAt(ROOM + Math.random() * w, ROOM) : smokeAt(ROOM + (Math.random() < 0.5 ? 0 : w), ROOM + Math.random() * h));
  }

  private size(card: HTMLCanvasElement): [number, number] {
    return [card.clientWidth - 2 * ROOM, card.clientHeight - 2 * ROOM];
  }

  private sparks(): void {
    if (this.card) this.bits.push(...sparksFrom(ROOM + this.size(this.card)[0] - NUMBER_AT, ROOM));
  }

  private burst(): void {
    if (!this.card || !this.number) return;
    const { left, top, width, height } = this.number.getBoundingClientRect();
    burst(this.stage, { x: left + width / 2, y: top + height / 2, along: this.size(this.card)[0] - NUMBER_AT - RADIUS, free: 20 });
  }

  private bump(scale: number): void {
    this.number?.parentElement?.animate({ transform: [`scale(${scale})`, "scale(1)"] }, { duration: 320, easing: BOUNCE });
  }

  private start(): void {
    this.last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      // Half the frames will do while it is calm.
      this.skipped = this.pace < 0.5 && !this.bits.length && !this.skipped;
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
    return this.row < 5 && this.on < 0.01 && !this.bits.length;
  }

  private step(dt: number): void {
    const toward = (now: number, to: number, speed: number) => now + (to - now) * (1 - Math.exp(-dt * speed));
    this.clock += dt;
    this.pace = toward(this.pace, this.clock - this.answeredAt < CALM_AFTER ? 0.7 : CALM, 2.2);
    this.time += dt * this.pace;
    if (this.race < 1) {
      this.race = Math.min(1, this.race + dt / RACE);
      if (this.race === 1) {
        // Back at the number.
        this.from = 0;
        this.flash = 0.25;
        if (this.stage === 2) this.sparks();
        else this.burst();
        this.bump(1.12);
      }
    }
    const burns = this.row >= 10;
    this.on = toward(this.on, burns ? 1 : 0, burns ? 20 : 9);
    this.hold = toward(this.hold, 0, 5);
    this.swell = toward(this.swell, this.hold, 10);
    this.flash = toward(this.flash, 0, 3);
    this.gulp = toward(this.gulp, 0, 6);
    this.bits = moveBits(this.bits, dt);
  }

  private colorsOf(stage: number): Rgb[] {
    return stage > 3 ? this.palette.star : stage > 2 ? this.palette.beam : this.palette.fire;
  }

  private draw(): void {
    const { stage, from, race, swell, time } = this;
    const beam = stage > 2 ? 1 : 0;
    const beat = lessMotion() ? 0.6 : 0.5 + 0.22 * Math.sin(this.clock * 2.6);
    const look = { colors: this.colorsOf(stage), beam, time, beat };
    if (this.card) {
      const g = clear(this.card);
      if (stage > 1 && this.on > 0.01) {
        const eased = race < 0.5 ? 2 * race ** 2 : 1 - 2 * (1 - race) ** 2;
        g.globalAlpha = this.on;
        drawFire(g, ROOM, RADIUS, { ...look, halo: 0.7 + 0.3 * beam + 1.1 * swell }, {
          width: 4.2 + (0.4 + 0.9 * beat) * beam + (race < 1 ? 1 : 0) + 3 * swell,
          start: NUMBER_AT - RADIUS,
          share: race < 1 ? 0.02 + 0.98 * eased : 1,
          old: from ? { colors: this.colorsOf(from), beam: from > 2 ? 1 : 0 } : null,
          flash: this.flash,
          tint: 0.04 + 0.12 * beat + 0.12 * swell, // faint: a word is read on it
        });
        g.globalAlpha = 1;
        const light = from === 2 ? eased : beam;
        if (light) twinkle(g, ROOM, ...this.size(this.card), time, stage > 3 ? 26 : 46, light * this.on);
      }
      drawBits(g, this.bits, this.palette.fire);
    }
    // After a miss it falls off as it was.
    if (!this.number || this.row < 5) return;
    const g = clear(this.number);
    const height = this.number.clientHeight - 2 * NUMBER_ROOM;
    if (stage > 1) drawFire(g, NUMBER_ROOM, height / 2, { ...look, halo: 0.5 + 0.5 * beam });
    else this.flame(g, height);
  }

  private flame(g: CanvasRenderingContext2D, height: number): void {
    const { fire } = this.palette;
    const tall = height * (0.62 + 0.05 * (this.row - 5)) * (1 + 0.3 * this.gulp);
    const x = NUMBER_ROOM + height * 0.46;
    const y = NUMBER_ROOM + height * 0.8;
    const wild = 0.45 + 0.5 * this.pace;
    for (const [part, bottom, top, reach, speed] of [["outer", 2, 1, 0.45, 1], ["core", 4, 3, 0.6, 1.15]] as const) {
      const colors = g.createLinearGradient(0, y, 0, y - tall * reach);
      colors.addColorStop(0, css(fire[bottom]));
      colors.addColorStop(1, css(fire[top]));
      g.fillStyle = colors;
      g.fill(flamePath(part, x, y, tall, this.time * speed, wild));
    }
  }
}

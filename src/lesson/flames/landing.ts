// What the bar shows. A right answer sends a spark, and the bar, its count and the
// fire stay as they were until it lands. Outlives the bar, as every exercise draws
// its own.

import { stageOf } from "../../fire/stages.ts";

export type Shown = { lesson: string; row: number; share: number }; // share: of the bar that is filled

// Sends a spark. False if none can fly.
type Send = (from: Shown, onLand: () => void) => boolean;

export class Landing {
  private shown: Shown | null = null;
  private flying: Shown[] = []; // what each spark brings, the first to land first
  private listeners = new Set<() => void>();

  get = (): Shown | null => this.shown;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  // The lesson is now at `next`.
  goTo(next: Shown, send: Send): void {
    const { shown } = this;
    if (!shown || shown.lesson !== next.lesson) return this.show(next);
    const latest = this.flying.at(-1);
    const { row } = latest ?? shown;
    if (latest && next.row === row) {
      latest.share = next.share;
      return;
    }
    if (next.row > row && stageOf(next.row) > 0) {
      const flight = { ...next };
      if (send(shown, () => this.land(flight))) return void this.flying.push(flight);
    }
    this.show(next); // a miss, too: what is still flying brings nothing
  }

  private land(flight: Shown): void {
    const at = this.flying.indexOf(flight);
    if (at >= 0) this.show(flight, this.flying.slice(at + 1));
  }

  private show(next: Shown, flying: Shown[] = []): void {
    this.flying = flying;
    this.shown = next;
    for (const listener of this.listeners) listener();
  }
}

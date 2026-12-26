// What the panda in the header is doing. It reacts to every answer the app
// judges, and wears its shades while enough of them in a row are right.

import { useSyncExternalStore } from "react";
import type { Move } from "./moves.ts";

export type Mood = { move: Move; at: number }; // at = when it began

export const SHADES_AT = 5; // right answers in a row

let mood: Mood = { move: "rest", at: -Infinity };
const subs = new Set<() => void>();

const wearsShades = () => mood.move === "drop" || mood.move === "cool";

function start(move: Move): void {
  mood = { move, at: performance.now() };
  subs.forEach((fn) => fn());
}

// `inARow`: right answers in a row, this one included.
export function pandaReacts(right: boolean, inARow: number): void {
  if (right) start(wearsShades() ? "cool" : inARow >= SHADES_AT ? "drop" : "yes");
  else start(wearsShades() ? "knocked" : "gasp");
}

// A new round: the count starts over.
export function pandaRests(): void {
  if (wearsShades()) start("lift");
}

export const getMood = (): Mood => mood;

export const useMood = (): Mood =>
  useSyncExternalStore((fn) => {
    subs.add(fn);
    return () => subs.delete(fn);
  }, getMood);

// What the town of a lesson looks like. The kind changes with every ten lessons; the buildings follow
// from the lesson's id, so they look random but are the same on every visit, and nothing is saved.

import { LAYOUTS } from "./layouts.ts";

export const KINDS = ["west", "water", "coast", "north", "desert", "snow"] as const;
export type Kind = (typeof KINDS)[number];
const PER_KIND = 10;

// One of each for the five parts, grander towards the end.
export const TIERS = [
  ["hut", "gate"],
  ["house", "workshop"],
  ["shop", "market"],
  ["tea", "school", "stage"],
  ["temple", "tower", "mansion", "palace"],
];

export type Look = {
  kind: Kind;
  layout: number; // of layouts.ts, never the same twice in a row
  buildings: string[];
  flip: boolean; // the layout is mirrored
  peek: number; // a panda looks around this building once it is up; most towns have none
  swims: boolean; // one swims, if there is water
};

function pick(id: string, what: string, count: number): number {
  let h = 2166136261;
  for (const c of id + what) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  h = Math.imul(h ^ (h >>> 13), 1540483477);
  return ((h ^ (h >>> 15)) >>> 0) % count;
}

// All of them in every round, each round in another order.
function layoutAt(place: number): number {
  const n = LAYOUTS.length;
  const round = Math.floor(place / n);
  return ((place % n) * (round % 2 ? n - 1 : 1) + (round % 2 ? n - 2 : 0)) % n;
}

// place: how many lessons came before it.
export function lookOf(id: string, place: number): Look {
  return {
    kind: KINDS[Math.floor(place / PER_KIND) % KINDS.length],
    layout: layoutAt(place),
    buildings: TIERS.map((tier, i) => tier[pick(id, `part${i}`, tier.length)]),
    flip: pick(id, "side", 2) === 1,
    peek: pick(id, "peek", 12),
    swims: pick(id, "swim", 3) === 0,
  };
}

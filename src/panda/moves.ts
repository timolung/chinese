// How the panda moves: each move gives its pose at a time in ms, so it can be
// drawn at any moment and starts and stops anywhere. Pure.

export type Pose = {
  nod: number; // 1 = head tipped down, below 0 = thrown back
  drop: number; // 0 = the shades are its ears, 1 = they are on its eyes
  squash: number; // wider and lower, or below 0 the other way
  gleam: number; // 0 to 1, a glint passing over a lens
  eyes: "open" | "shock" | "happy";
  mouth: "smile" | "wide" | "grin" | "flat" | "o";
  look: readonly [number, number];
};

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const over = (ms: number, from: number, to: number) => clamp((ms - from) / (to - from));
const inOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const spring = (ms: number, size: number, len: number) =>
  ms < 0 ? 0 : size * Math.exp(-ms / len) * Math.cos((ms / len) * 3.4);

const pose = (change: Partial<Pose>): Pose => ({
  nod: 0,
  drop: 0,
  squash: 0,
  gleam: 0,
  eyes: "open",
  mouth: "smile",
  look: [0, 0],
  ...change,
});

export const MOVE_MS = 1400; // every move is over by then
const LAND = 480; // the shades reach the eyes

const yes = (ms: number) => Math.sin(Math.PI * over(ms, 30, 400));
const gasp = (ms: number) =>
  ({
    nod: spring(ms, -1, 150),
    squash: spring(ms, -0.07, 120),
    eyes: ms < 850 ? "shock" : "open",
    mouth: ms < 850 ? "o" : ms < 1300 ? "flat" : "smile",
  }) as const;

export const MOVES = {
  rest: () => pose({}),
  // Right: a nod and a smile.
  yes: (ms) => pose({ nod: yes(ms), ...(ms < 750 && { eyes: "happy", mouth: "wide" }) }),
  // Right in a row: looks up, tips its head, and the ears slide onto its eyes.
  drop: (ms) =>
    pose({
      nod: ms < LAND ? inOut(over(ms, 130, 350)) : spring(ms - LAND, 1, 140),
      drop: over(ms, 330, LAND) ** 2,
      squash: spring(ms - LAND, 0.06, 130),
      gleam: over(ms, LAND + 40, LAND + 440),
      mouth: ms < 130 ? "smile" : ms < LAND ? "flat" : "grin",
      look: ms < 330 ? [0, -1] : [0, 0],
    }),
  // Right with the shades on.
  cool: (ms) => pose({ nod: yes(ms), drop: 1, gleam: over(ms, 250, 650), mouth: "grin" }),
  // Wrong: startled. With the shades on, they fly back up.
  gasp: (ms) => pose(gasp(ms)),
  knocked: (ms) => pose({ ...gasp(ms), drop: (1 - over(ms, 0, 240)) ** 3 }),
  // Something new begins: puts them back up.
  lift: (ms) => pose({ drop: 1 - inOut(over(ms, 0, 300)) }),
} satisfies Record<string, (ms: number) => Pose>;

export type Move = keyof typeof MOVES;

// With Reduce Motion on: the faces change, but nothing moves.
export const still = (p: Pose): Pose => ({ ...p, nod: 0, squash: 0, gleam: 0, drop: Math.round(p.drop) });

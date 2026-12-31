// The ground of a town as SVG text: the road, what lies behind the first buildings, and trees.
// Mirrored by turning x around, so that nothing is lit from the wrong side.

import { A, L, tree } from "./kit.ts";
import { HEIGHT, LAYOUTS, roadOf, WIDTH, type Point } from "./layouts.ts";
import type { Kind } from "./route.ts";

type Mirror = (x: number) => number;
// left: the first building stands on the left. What is in the water is on the other side.
type Scene = (at: { fx: Mirror; left: boolean; pond: Point }) => string;

const ripples = (...at: [number, number][]) => at.map(([x, y]) => L(`M${x} ${y}q10 -4 20 0t20 0`, "ripple", 1.6)).join("");
const boat = (x: number, y: number) =>
  A(`M${x - 17} ${y}h34l-6 9h-22z`, "trim") + L(`M${x} ${y}v-27`, "trim", 1.8) +
  A(`M${x + 2} ${y - 26}q15 9 13 21h-13zM${x - 2} ${y - 22}q-10 8 -9 17h9z`, "cloth2");
const PALM = [[-17, 2], [-13, -9], [0, -13], [13, -9], [17, 2]];
const palm = (x: number, y: number) =>
  L(`M${x} ${y}q3 -18 1 -34`, "trim", 3) +
  PALM.map(([a, b], i) => L(`M${x + 1} ${y - 34}q${a * 0.6} ${b - 5} ${a} ${b + 3}`, i % 2 ? "tree" : "tree2", 4)).join("");

const SCENE: Record<Kind, Scene> = {
  water: () =>
    A("M0 92Q60 84 120 92T240 90T360 92V116Q300 122 240 115T120 117T0 114Z", "water") + ripples([30, 102], [286, 104]),
  north: () =>
    A("M0 122V98h14v-7h12v7h14v-7h12v7h14v-7h12v7h14v-7h12v7h20v24zM360 122V98h-14v-7h-12v7h-14v-7h-12v7h-14v-7h-12v7h-14v-7h-12v7h-20v24z", "tile"),
  west: () =>
    A("M0 124Q40 70 84 108Q120 78 156 124ZM204 124Q244 74 280 106Q318 72 360 118V124Z", "h1") +
    A("M0 124Q22 98 60 124ZM300 124Q330 96 360 124Z", "h2"),
  snow: () =>
    A("M0 124L46 78L92 124ZM250 124L306 74L360 122V124Z", "h2") +
    A("M46 78l-15 15q8 5 15 -1q7 6 15 1zM306 74l-17 15q9 6 17 -1q8 6 17 0z", "ridge"),
  desert: ({ fx, pond: [x, y] }) =>
    A("M0 124Q60 82 128 116Q90 118 80 124ZM360 124Q300 78 226 118Q262 116 280 124Z", "h2") +
    `<ellipse cx="${fx(x)}" cy="${y}" rx="38" ry="12" fill="var(--water)"/>` + ripples([fx(x) - 18, y + 1]),
  coast: ({ left }) =>
    A("M0 76H360V108Q300 122 240 110T120 113T0 108Z", "water") +
    ripples([20, 98], [120, 102], [230, 99]) + boat(left ? 300 : 60, 96),
};

const TREES: Record<Kind, [typeof palm, typeof palm]> = (() => {
  const [round, fir, bamboo] = [0, 1, 2].map((k) => (x: number, y: number): string => tree(x, y, k));
  return {
    water: [bamboo, round], north: [round, fir], west: [fir, bamboo],
    snow: [fir, fir], desert: [palm, round], coast: [palm, round],
  };
})();

function road(layout: number, fx: Mirror): string {
  const at = ([x, y]: Point) => `${fx(x).toFixed(1)} ${y.toFixed(1)}`;
  const parts = roadOf(layout);
  const [x, y] = parts[0].from;
  const d = parts.map(({ c1, c2, to }) => `C${at(c1)} ${at(c2)} ${at(to)}`).join("");
  const line = (color: string, w: number, top: number) =>
    `<path d="M${at([x, top])}${d}" fill="none" stroke="var(--${color})" stroke-width="${w}"/>`;
  // Its edge starts a little lower, or it shows as a line across where two towns join.
  return line("stone", 20, y + 1.5) + line("road-c", 16, y);
}

export function land(kind: Kind, layout: number, flip: boolean): string {
  const fx: Mirror = (x) => (flip ? WIDTH - x : x);
  const { buildings, trees, pond } = LAYOUTS[layout];
  return (
    // Laps over the town above in a wave.
    A(`M0 1Q50 -13 110 -6T230 -9T360 0V${HEIGHT}H0Z`, "ground") +
    buildings.slice(1).map(([x, y]) => `<ellipse cx="${fx(x)}" cy="${y}" rx="86" ry="25" fill="var(--field)"/>`).join("") +
    SCENE[kind]({ fx, left: fx(buildings[0][0]) < WIDTH / 2, pond }) + road(layout, fx) +
    trees.map(([x, y], i) => TREES[kind][i % 2](fx(x), y)).join("")
  );
}

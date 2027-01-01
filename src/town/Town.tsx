// The town of one lesson: a building with a sign for each of its parts, beside a road that
// runs on into the next town. The board with the words is up to the caller.

import { useId, useMemo, type ReactNode } from "react";
import { MOVES } from "../panda/moves.ts";
import { Panda } from "../panda/Panda.tsx";
import { Peek, Swimmer } from "./HiddenPandas.tsx";
import { A, build, L, widthOf } from "./kit.ts";
import { land } from "./land.ts";
import { alongRoad, HEIGHT, LAYOUTS, WIDTH } from "./layouts.ts";
import { Disc, DiscFlash, pandaAt, sideFor, Speech, StartButton, type Stop } from "./NowStop.tsx";
import type { Look } from "./route.ts";

export const TOWN_RATIO = HEIGHT / WIDTH;
const NO_BOARD = 84; // what the board covers is cut off without one

// Red lanterns on both sides of a building: one each for a great lesson, three for a perfect.
function lanterns(building: string, x: number, y: number, each: number): string {
  const lamp = (cx: number, cy: number) =>
    `<circle cx="${cx}" cy="${cy}" r="15" fill="url(#town-glow)"/>` + L(`M${cx} ${cy - 9}V${cy + 12}`, "lantern-trim", 1.4) +
    `<ellipse cx="${cx}" cy="${cy}" rx="6.2" ry="5.4" fill="var(--lantern)"/>` +
    A(`M${cx - 3} ${cy - 6.4}h6v1.8h-6zM${cx - 3} ${cy + 4.6}h6v1.8h-6z`, "lantern-trim");
  const top = y - 14 - each * 18;
  const half = Math.min(68, widthOf(building) / 2 + 16);
  return [x - half, x + half].map((px) =>
    L(`M${px} ${y}V${top}`, "trim", 2.6) + Array.from({ length: each }, (_, i) => lamp(px, top + 12 + i * 18)).join(""),
  ).join("");
}

// Which side of a building the road is on: 1 is right.
function roadSide({ layout, flip }: Look, i: number): number {
  const [x, y] = LAYOUTS[layout].buildings[i];
  const [roadX] = alongRoad(layout).reduce((a, b) => (Math.abs(b[1] - y) < Math.abs(a[1] - y) ? b : a));
  return Math.sign(roadX - x) * (flip ? -1 : 1);
}

// Little flags on two strings across the town, for one that is finished.
const FLAGS = ["cloth", "gilt", "lan", "tree2"];
const HALF = WIDTH / 2;
const bunting = [0, HALF].map((from) =>
  L(`M${from} 80q${HALF / 2} 44 ${HALF} 0`, "trim", 1.2) +
  Array.from({ length: 8 }, (_, i) => {
    const t = (i + 0.5) / 8;
    return A(`M${from + HALF * t - 6} ${80 + 88 * t * (1 - t)}h12l-6 12z`, FLAGS[i % FLAGS.length]);
  }).join(""),
).join("");

export function Town({ look, signs, up, now = false, later = false, isNew = false, lanternsEach = 0, onBuilding, stop, children }: {
  look: Look;
  signs: string[];
  up: number; // how many buildings stand
  now?: boolean; // the next one is the part to do now: a plan in clay lines
  later?: boolean; // not to be done yet: all gray
  isNew?: boolean; // the last one has just gone up
  lanternsEach?: number; // on each side of a building
  onBuilding?: (i: number) => void; // makes those that stand buttons, with a sage outline
  stop?: Stop; // makes the part to do now a button that stands out
  children?: ReactNode; // the board
}) {
  const id = useId(); // with the number of a building, for its taps
  const { kind, layout, flip, buildings, peek } = look;
  const finished = up === buildings.length;
  const ground = useMemo(() => land(kind, layout, flip), [kind, layout, flip]);
  const spots = LAYOUTS[layout].buildings.map(([x, y]) => ({ x: flip ? WIDTH - x : x, y }));
  const side = now && !finished ? sideFor(spots[up].x, roadSide(look, up), !!stop?.says) : 1; // of the panda
  const top = children ? 0 : NO_BOARD;
  const at = (x: number, y: number) => ({ left: `${(x / WIDTH) * 100}%`, top: `${((y - top) / (HEIGHT - top)) * 100}%` });
  return (
    <section data-style={kind} className={`town ${later ? "town-later" : ""} relative bg-[var(--ground)] ${children ? "" : "overflow-hidden"}`}
      style={{ aspectRatio: `${WIDTH} / ${HEIGHT - top}` }}>
      <svg viewBox={`0 ${top} ${WIDTH} ${HEIGHT - top}`} aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <radialGradient id="town-glow">
            <stop offset="0" stopColor="var(--glow)" />
            <stop offset="1" stopColor="var(--glow)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g dangerouslySetInnerHTML={{ __html: ground + (finished ? bunting : "") }} />
        {look.swims && (kind === "water" || kind === "coast") ? (
          <Swimmer x={spots[0].x < WIDTH / 2 ? 236 : 100} y={kind === "water" ? 90 : 84} cool={peek % 2 === 0} />
        ) : null}
        {buildings.map((building, i) => {
          const { x, y } = spots[i];
          const plan = now && i === up;
          return (
            <g key={i} id={id + i} onClick={plan ? stop?.onStart : undefined} data-tap={plan && stop ? "shape" : undefined}
              className={plan && stop ? "cursor-pointer" : undefined} style={{ transformOrigin: `${x}px ${plan ? y - 19 : y}px` }}>
              {i === peek && i < up ? <Peek building={building} x={x} y={y} /> : null}
              {plan && stop ? <Disc building={building} x={x} y={y} quiet={stop.quiet} /> : null}
              {onBuilding && i < up ? (
                <g className="town-outline" dangerouslySetInnerHTML={{ __html: build(building, x, y, 4) }} />
              ) : null}
              <g className={plan ? "town-plan" : isNew && i === up - 1 ? "town-up" : undefined}
                style={{ transformOrigin: `${x}px ${y}px` }}
                dangerouslySetInnerHTML={{
                  __html: build(building, x, y, plan ? 3 : i < up ? 4 : 0) +
                    (lanternsEach ? lanterns(building, x, y, lanternsEach) : ""),
                }}
              />
              {onBuilding && i < up ? (
                <g className="town-outline town-flash tap-flash" dangerouslySetInnerHTML={{ __html: build(building, x, y, 4) }} />
              ) : null}
              {plan && stop ? <DiscFlash building={building} x={x} y={y} /> : null}
            </g>
          );
        })}
      </svg>
      {children}
      {onBuilding ? signs.slice(0, up).map((name, i) => {
        const { x, y } = spots[i];
        const width = Math.max(64, widthOf(buildings[i]) + 12);
        return (
          <button key={name} type="button" aria-label={`${name}, done`} onClick={() => onBuilding(i)} data-tap="shape" data-shape={id + i}
            className="absolute! -translate-x-1/2 -translate-y-full rounded-lg"
            style={{ ...at(x, y + 28), width: `${(width / WIDTH) * 100}%`, height: `${(88 / (HEIGHT - top)) * 100}%` }} />
        );
      }) : null}
      {signs.map((name, i) => {
        const { x, y } = spots[i];
        const plan = now && i === up;
        if (plan && stop)
          return (
            <span key={name} style={at(x, y + 7)} className="absolute z-1 -translate-x-1/2">
              <StartButton {...stop} shape={id + up} />
            </span>
          );
        return (
          <span key={name} style={at(x, y + 7)}
            className={`pointer-events-none absolute -translate-x-1/2 rounded-md bg-surface px-2 text-xs leading-5 ${
              plan ? "border-2 border-[var(--mark)] font-semibold text-highlight"
              : i < up ? "border border-accent-border text-accent"
              : "border border-dashed border-border-hover text-text-muted"
            }`}>
            {i < up ? "✓ " : ""}{name}
          </span>
        );
      })}
      {finished ? [-1, 1].map((side) => (
        // Two pandas cheer at the last building.
        <span key={side} className="pointer-events-none absolute w-[8.5%] -translate-x-1/2 -translate-y-full"
          style={at(spots[up - 1].x + side * 27, spots[up - 1].y + 9)}>
          <Panda pose={{ ...MOVES.yes(200), nod: side * 0.6 }} />
        </span>
      )) : null}
      {now && up < buildings.length ? (
        <span className="pointer-events-none absolute z-1 w-[10.5%] -translate-x-1/2 -translate-y-full"
          style={at(spots[up].x + (stop ? pandaAt(buildings[up]) : 66) * side, spots[up].y + 6)}>
          <Panda pose={isNew ? MOVES.yes(200) : MOVES.rest()} />
          {stop?.says ? <Speech side={side}>{stop.says}</Speech> : null}
        </span>
      ) : null}
    </section>
  );
}

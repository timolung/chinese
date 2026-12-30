// One town: a river, its name board and up to ten buildings with signs along a street. Has the
// height of its last plot, and is only drawn near the screen.

import { Fragment, memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MOVES } from "../panda/moves.ts";
import { Panda } from "../panda/Panda.tsx";
import { hasPeek, hasSwimmer, Peek, Swimmer } from "./HiddenPandas.tsx";
import { A, build, L, tree } from "./kit.ts";
import { kindAt, PER_TOWN, townAt, type Style } from "./route.ts";

const STEP = 196; // from one building to the next on the same side
const TOP = 270;
const heightOf = (count: number) => TOP + (count - 1) * STEP / 2 + 108;
const spot = (i: number) => ({ x: i % 2 ? 268 : 92, y: TOP + (i >> 1) * STEP + (i % 2) * 98 });
const TREES: Record<Style, [number, number]> = { water: [2, 0], north: [0, 1], west: [1, 2] };

function ground(style: Style, HEIGHT: number): string {
  const fields = [[60, 300], [320, 420], [40, 640], [330, 820], [60, 1010]];
  const trees = [[250, 214, 0], [336, 222, 1], [300, 250, 0], [14, 214, 1], [344, 1130, 0], [30, 1168, 1], [74, 1160, 0], [120, 1172, 1], [10, 470, 1], [350, 560, 0], [8, 860, 0], [352, 760, 1]];
  return (
    `<rect width="360" height="${HEIGHT}" fill="var(--ground)"/>` +
    fields.map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="86" ry="25" fill="var(--field)"/>`).join("") +
    L(`M180 0V${HEIGHT}`, "stone", 22) + L(`M180 0V${HEIGHT}`, "road-c", 18) +
    A("M0 10Q60 0 120 9T240 7T360 9V50Q300 58 240 49T120 51T0 48Z", "water") +
    L("M24 24q10 -4 20 0t20 0M286 36q10 -4 20 0t20 0M96 40q8 -3 16 0", "ripple", 1.6) +
    A("M106 52Q132 14 180 14T254 52H214Q206 26 180 26T146 52Z", "stone") +
    trees.map(([x, y, i]) => tree(x, y, TREES[style][i])).join("")
  );
}

// Red lanterns on both sides of a building: one each for a great lesson, three for a perfect.
function lanterns(x: number, y: number, each: number): string {
  const lamp = (cx: number, cy: number) =>
    `<circle cx="${cx}" cy="${cy}" r="15" fill="url(#town-glow)"/>` + L(`M${cx} ${cy - 9}V${cy + 12}`, "lantern-trim", 1.4) +
    `<ellipse cx="${cx}" cy="${cy}" rx="6.2" ry="5.4" fill="var(--lantern)"/>` +
    A(`M${cx - 3} ${cy - 6.4}h6v1.8h-6zM${cx - 3} ${cy + 4.6}h6v1.8h-6z`, "lantern-trim");
  const top = y - 14 - each * 18;
  return [x - 74, x + 74].map((px) =>
    L(`M${px} ${y}V${top}`, "trim", 2.6) + Array.from({ length: each }, (_, i) => lamp(px, top + 12 + i * 18)).join(""),
  ).join("");
}

// The lesson to do now is a plan in clay lines of what it will be, and what is up so far.
const drawn = (kind: string, x: number, y: number, { now, stage }: Building) =>
  now && stage < 3
    ? `<g class="town-plan">${build(kind, x, y, 3)}</g>` + (stage ? build(kind, x, y, stage) : "")
    : build(kind, x, y, stage);

export type Building = { now: boolean; stage: number; words: number; sign: ReactNode; label: string; lanterns: number };

export const Town = memo(function Town({ n, theme, buildings, onOpen, onBoard, marker, current }: {
  theme: string;
  onBoard: () => void;
  marker?: ReactNode;
  current: number;
  n: number;
  buildings: Building[];
  onOpen: (place: number) => void;
}) {
  const box = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "1200px 0px" });
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);
  const { zh, py, style } = townAt(n);
  const HEIGHT = heightOf(buildings.length);
  const land = useMemo(() => (near ? ground(style, HEIGHT) : ""), [near, style, HEIGHT]);
  const words = buildings.reduce((sum, b) => sum + b.words, 0);
  const known = buildings.reduce((sum, b) => sum + (b.stage === 4 ? b.words : 0), 0);
  const done = buildings.filter((b) => b.stage === 4).length;
  return (
    <section ref={box} data-style={style} className="town relative bg-[var(--ground)]" style={{ aspectRatio: `360 / ${HEIGHT}` }}>
      {marker && <div className="absolute inset-x-0" style={{ top: `${depthOf(current, buildings.length) * 100}%` }}>{marker}</div>}
      {near ? (
        <>
          <svg viewBox={`0 0 360 ${HEIGHT}`} aria-hidden="true" className="absolute inset-0 h-full w-full">
            <defs>
              <radialGradient id="town-glow">
                <stop offset="0" stopColor="var(--glow)" />
                <stop offset="1" stopColor="var(--glow)" stopOpacity="0" />
              </radialGradient>
            </defs>
            <g dangerouslySetInnerHTML={{ __html: land }} />
            {hasSwimmer(n) ? <Swimmer town={n} /> : null}
            {buildings.map((b, i) => (
              <Fragment key={i}>
                {hasPeek(n * PER_TOWN + i, b.stage) ? (
                  <Peek place={n * PER_TOWN + i} kind={kindAt(n * PER_TOWN + i).kind} {...spot(i)} />
                ) : null}
                <g onClick={() => onOpen(n * PER_TOWN + i)} className="cursor-pointer"
                  dangerouslySetInnerHTML={{ __html: drawn(kindAt(n * PER_TOWN + i).kind, spot(i).x, spot(i).y, b) + (b.lanterns ? lanterns(spot(i).x, spot(i).y, b.lanterns) : "") }} />
              </Fragment>
            ))}
          </svg>
          <button type="button" onClick={onBoard} data-tap="drop"
            className="absolute! inset-x-[4%] rounded-lg border border-border bg-surface px-3 py-1.5 text-left text-xs text-text-muted"
            style={{ top: `${(60 / HEIGHT) * 100}%` }}>
            <p className="flex items-baseline justify-between gap-2">
              <span><b className="zh mr-2 text-xl font-medium text-text">{zh}</b>{py}</span>
              <span>Town {n + 1} ›</span>
            </p>
            <span className="block font-medium text-text">{theme}</span>
            <span className="flex justify-between gap-2"><span>{done} of {buildings.length} lessons</span><span>{known} of {words} words</span></span>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-border">
              <div className="h-full bg-accent" style={{ width: `${(done / buildings.length) * 100}%` }} />
            </div>
          </button>
          {buildings.map((b, i) => (
            <button key={i} type="button" aria-label={b.label} onClick={() => onOpen(n * PER_TOWN + i)}
              className="absolute block w-[43%] text-left"
              style={{ left: i % 2 ? "52.6%" : "4.2%", top: `${((spot(i).y + 7) / HEIGHT) * 100}%` }}>
              {(n * PER_TOWN + i) % 4 === 1 && !b.lanterns ? (
                <span className="pointer-events-none absolute -top-8 left-2 w-9 -rotate-12">
                  <Panda pose={[MOVES.yes, MOVES.gasp, MOVES.cool][(i + n) % 3](200)} />
                </span>
              ) : null}
              {b.sign}
            </button>
          ))}
        </>
      ) : null}
    </section>
  );
});

// Where a building stands, for scrolling to it before its town is drawn.
export const depthOf = (place: number, count: number) => (spot(place % PER_TOWN).y + 40) / heightOf(count);

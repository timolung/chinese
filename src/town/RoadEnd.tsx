// Where the road ends, after the last lesson: a palace. In gray lines until every lesson is done.
// As high as a town, so that every place on the road is.

import { useMemo, type ReactNode } from "react";
import { MOVES } from "../panda/moves.ts";
import { Panda } from "../panda/Panda.tsx";
import { A, build, L, tree } from "./kit.ts";
import { HEIGHT, WIDTH } from "./layouts.ts";

const DOOR = [200, 300] as const;
const ROAD = `M180 -14V60C180 118 42 104 42 190V310C42 410 ${DOOR[0]} 420 ${DOOR[0]} 340V${DOOR[1]}`;
const PANDAS = [[86, 372], [136, 404], [262, 404], [314, 372], [292, 440], [110, 444]] as const;

const line = (color: string, w: number) => `<path d="${ROAD}" fill="none" stroke="var(--${color})" stroke-width="${w}"/>`;
const ground =
  A(`M0 1Q50 -13 110 -6T230 -9T360 0V${HEIGHT}H0Z`, "ground") +
  A("M0 124Q40 70 84 108Q120 78 156 124ZM204 124Q244 74 280 106Q318 72 360 118V124Z", "h1") +
  A("M0 124Q22 98 60 124ZM300 124Q330 96 360 124Z", "h2") +
  `<ellipse cx="${DOOR[0]}" cy="${DOOR[1] + 24}" rx="150" ry="58" fill="var(--field)"/>` +
  line("stone", 20) + line("road-c", 16) +
  [[14, 230], [346, 340], [20, 400], [342, 440], [16, 456]].map(([x, y], i) => tree(x, y, i % 3)).join("");
const lanterns = [-40, 40].map((dx) =>
  L(`M${DOOR[0] + dx} 372V322`, "trim", 2.6) +
  `<circle cx="${DOOR[0] + dx}" cy="334" r="18" fill="url(#end-glow)"/><ellipse cx="${DOOR[0] + dx}" cy="334" rx="8" ry="7" fill="var(--lantern)"/>`,
).join("");

export function RoadEnd({ done, isNew, onOpen, children }: {
  done: boolean;
  isNew: boolean; // it has just been reached
  onOpen?: () => void;
  children: ReactNode; // what the sign says
}) {
  const palace = useMemo(() => build("palace", 0, 0, done ? 4 : 3), [done]);
  const sign = `absolute! inset-x-[4%] top-[5%] block rounded-lg px-3 py-2 text-left bg-surface ${done ? "border border-accent-border" : "border border-dashed border-border-hover"}`;
  return (
    <section data-style="west" className={`town ${done ? "" : "town-later"} relative overflow-x-clip bg-[var(--ground)]`}
      style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          {["town-glow", "end-glow"].map((id) => (
            <radialGradient key={id} id={id}>
              <stop offset="0" stopColor="var(--glow)" />
              <stop offset="1" stopColor="var(--glow)" stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>
        <g dangerouslySetInnerHTML={{ __html: ground }} />
        <g transform={`translate(${DOOR[0]} ${DOOR[1]}) scale(2.1)`} onClick={onOpen} className={onOpen && "cursor-pointer"}>
          <g className={done ? (isNew ? "town-up" : undefined) : "town-plan [--mark:var(--stone)]"} dangerouslySetInnerHTML={{ __html: palace }} />
        </g>
        {done ? <g dangerouslySetInnerHTML={{ __html: lanterns }} /> : null}
      </svg>
      {onOpen ? <button type="button" onClick={onOpen} className={sign}>{children}</button> : <div className={sign}>{children}</div>}
      {done ? PANDAS.map(([x, y], i) => (
        <span key={x} className="pointer-events-none absolute w-[10.5%] -translate-x-1/2 -translate-y-full"
          style={{ left: `${(x / WIDTH) * 100}%`, top: `${(y / HEIGHT) * 100}%` }}>
          <Panda pose={{ ...MOVES.yes(200), nod: x < DOOR[0] ? 0.6 : -0.6, drop: i === 1 ? 1 : 0 }} />
        </span>
      )) : null}
    </section>
  );
}

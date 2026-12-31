// Where the road begins, above the first lesson: a panda hikes up a hill to the sign that says so.

import { MOVES } from "../panda/moves.ts";
import { Panda } from "../panda/Panda.tsx";
import { FUR, INK } from "../panda/shape.ts";
import { A, L, tree } from "./kit.ts";
import { WIDTH } from "./layouts.ts";
import { KINDS } from "./route.ts";

const HEIGHT = 156; // the first town laps over the lowest 15
const ROAD = `M-6 130C40 132 74 122 104 107S180 72 180 122V${HEIGHT + 4}`;

const ground =
  A("M0 104L58 44L104 88L150 52L206 104ZM196 104L268 34L318 80L360 50V120H196Z", "h1") +
  A("M0 116Q52 78 104 104T214 96Q290 62 360 98V130H0Z", "h2") +
  A(`M0 124Q60 122 104 99T196 80Q280 80 360 112V${HEIGHT}H0Z`, "ground") +
  L(ROAD, "stone", 20) + L(ROAD, "road-c", 16) +
  tree(24, 118, 1) + tree(292, 100, 1) + tree(318, 112, 0) + tree(342, 124, 1) +
  // The posts of the sign.
  A("M205 100h44l12 7h-44z", "cast") + L("M212 102V48M242 102V48", "wall", 4);

export function RoadStart() {
  return (
    <section data-style={KINDS[0]} className="town relative overflow-x-clip bg-[var(--sky)]" style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
        <g dangerouslySetInnerHTML={{ __html: ground }} />
        <Hiker x={104} y={40} />
      </svg>
      <span className="absolute top-[22%] left-[63%] -translate-x-1/2 rounded-md border-2 border-[var(--trim)] bg-[var(--cloth2)] px-3 py-0.5 text-center leading-tight text-[var(--on-sign)] shadow-md">
        <span lang="zh" className="zh block text-lg leading-snug">起点</span>
        <span className="block text-xs">Start</span>
      </span>
    </section>
  );
}

// With a backpack and a stick, on its way to the right. x, y: its upper left corner.
function Hiker({ x, y }: { x: number; y: number }) {
  return (
    <svg x={x} y={y} width="54" height="66" viewBox="0 0 54 66" overflow="visible">
      <g className="town-hiker">
        <path d="M46 26L51 64" stroke="var(--wall)" strokeWidth="2.6" strokeLinecap="round" />
        <rect className="town-leg" x="17" y="50" width="9" height="14" rx="4.5" fill={INK} />
        <rect className="town-leg [animation-delay:-0.6s]" x="28" y="50" width="9" height="14" rx="4.5" fill={INK} />
        <rect x="3" y="30" width="17" height="24" rx="6" fill="var(--cloth)" stroke="var(--trim)" strokeWidth="1.4" />
        <rect x="1" y="25" width="19" height="8" rx="4" fill="var(--cloth2)" stroke="var(--trim)" strokeWidth="1.4" />
        <ellipse cx="27" cy="46" rx="12.5" ry="12" fill={FUR} stroke={INK} strokeWidth="1.2" />
        <path d="M33 42Q42 46 47.500 40" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <svg x="8" y="0" width="38" height="38" overflow="visible">
          <Panda pose={{ ...MOVES.rest(), look: [1, -0.4] }} />
        </svg>
      </g>
    </svg>
  );
}

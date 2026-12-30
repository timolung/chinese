// Pandas in the town besides the one at the part to do now. Where they are follows from
// the lesson (route.ts), so nothing is saved.

import { MOVES, type Pose } from "../panda/moves.ts";
import { Panda } from "../panda/Panda.tsx";
import { widthOf } from "./kit.ts";

const SIZE = 34;

// Looks around the outer corner of a building. Drawn before it, so it covers half the face.
export function Peek({ building, x, y }: { building: string; x: number; y: number }) {
  const side = x < 180 ? -1 : 1;
  const faces: Pose[] = [{ ...MOVES.rest(), look: [side, 0] }, MOVES.yes(200), MOVES.gasp(200)];
  const cx = x + side * (widthOf(building) / 2 + 5);
  return (
    <svg x={cx - SIZE / 2} y={y - SIZE - 1} width={SIZE} height={SIZE} overflow="visible">
      <g transform={`rotate(${side * 14} ${SIZE / 2} ${SIZE})`}>
        <Panda pose={faces[building.length % 3]} />
      </g>
    </svg>
  );
}

const SWIMMER = 24;

export function Swimmer({ x, y, cool }: { x: number; y: number; cool: boolean }) {
  return (
    <>
      {/* Cut off at the water. */}
      <svg x={x} y={y} width={SWIMMER} height={SWIMMER * 0.74} overflow="hidden">
        <svg width={SWIMMER} height={SWIMMER}>
          <Panda pose={cool ? MOVES.cool(200) : MOVES.rest()} />
        </svg>
      </svg>
      <path
        d={`M${x - 6} ${y + SWIMMER * 0.74}q4.5 -2.5 9 0t9 0t9 0t9 0`}
        fill="none" stroke="var(--ripple)" strokeWidth="1.6" strokeLinecap="round"
      />
    </>
  );
}

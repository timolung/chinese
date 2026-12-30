// Pandas in the town besides the ones on signs. Where they are follows from the
// place on the road, like the kind of building, so nothing is saved.

import { MOVES, type Pose } from "../panda/moves.ts";
import { Panda } from "../panda/Panda.tsx";
import { widthOf } from "./kit.ts";

const SIZE = 34;

// About one a town looks around the outer corner of a building that is up, where none
// sits on the sign (every fourth). Drawn before the building, which covers half its face.
export const hasPeek = (place: number, stage: number) => stage >= 3 && place % 7 === 3 && place % 4 !== 1;

export function Peek({ place, kind, x, y }: { place: number; kind: string; x: number; y: number }) {
  const side = x < 180 ? -1 : 1;
  const faces: Pose[] = [{ ...MOVES.rest(), look: [side, 0] }, MOVES.yes(200), MOVES.gasp(200)];
  const cx = x + side * (widthOf(kind) / 2 + 5);
  return (
    <svg x={cx - SIZE / 2} y={y - SIZE - 1} width={SIZE} height={SIZE} overflow="visible">
      <g transform={`rotate(${side * 14} ${SIZE / 2} ${SIZE})`}>
        <Panda pose={faces[Math.floor(place / 7) % 3]} />
      </g>
    </svg>
  );
}

// One swims in the river of every third town, in shades every other time.
export const hasSwimmer = (town: number) => town % 3 === 1;

export function Swimmer({ town }: { town: number }) {
  const x = town % 2 ? 292 : 40;
  const cool = town % 6 === 1;
  return (
    <>
      {/* Cut off at the water. */}
      <svg x={x} y={6} width={SIZE} height={SIZE * 0.74} overflow="hidden">
        <svg width={SIZE} height={SIZE}>
          <Panda pose={cool ? MOVES.cool(200) : MOVES.rest()} />
        </svg>
      </svg>
      <path
        d={`M${x - 7} ${6 + SIZE * 0.74}q6 -3 12 0t12 0t12 0t12 0`}
        fill="none" stroke="var(--ripple)" strokeWidth="1.8" strokeLinecap="round"
      />
    </>
  );
}

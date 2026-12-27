// The panda of a good lesson: with its shades on, and on fire when it was perfect.

import type { Pose } from "./moves.ts";
import { Panda } from "./Panda.tsx";

const COOL: Pose = { nod: 0, drop: 1, squash: 0, gleam: 0, eyes: "open", mouth: "wide", look: [0, 0] };

export function AwardPanda({ fire, className = "" }: { fire: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={`relative block ${fire ? "aspect-[76/78]" : "aspect-square"} ${className}`}>
      {fire ? (
        <>
          <svg viewBox="-6 -18 76 78" className="absolute inset-0 h-full w-full">
            <path fill="var(--mark)" d="M32-17C35-7 45-6 47 3C52 0 53-5 52-10C62-1 69 13 65 31C62 48 49 60 32 60S2 48-1 31C-5 13 3 3 10-5C11 2 13 5 17 6C18-4 28-7 32-17Z" />
            <path fill="var(--mark-soft)" d="M33-4C35 4 43 5 46 11C50 9 52 6 52 2C58 10 61 20 59 32C56 46 46 56 32 56S8 46 5 32C3 20 7 11 12 6C13 11 16 13 19 13C20 5 29 3 33-4Z" />
          </svg>
          <span className="absolute left-[13.2%] top-[25.6%] block w-[73.7%]">
            <Panda pose={COOL} />
          </span>
        </>
      ) : (
        <Panda pose={COOL} />
      )}
    </span>
  );
}

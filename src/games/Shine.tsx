// A question worth more than a point: gold when it wins a life back, silver when
// it wins time. A calm outline and a label while it is open, the full shine once
// it is won. `shineOf` goes on the card, the class `metal` on the characters in
// it. The label sits on the card's top edge, where no word reaches,
// on the left: the right is for the streak (streak/), whose fire also takes the
// outline; the label goes after it, on top.

import { stageOf } from "../fire/stages.ts";
import type { Earned } from "./earned.ts";
import { HEART } from "./LivesLeft.tsx";

const metalOf = (prize: Earned) => (prize.life ? "gold" : "silver");

export const shineOf = (prize: Earned | null, won = false): string =>
  prize ? `${won ? "won" : "at-stake"} ${metalOf(prize)}` : "";

// For a right answer: the prize it won, or else the fire of the streak from 10 on.
export const shineOfRight = (prize: Earned | null, row: number): string =>
  shineOf(prize, true) || ["", "", "won word-fire", "won word-beam", "won word-star"][stageOf(row)];

// The answer tapped, when right: sage, or the color of the streak from 10 on.
export const rightAnswer = (row: number): string =>
  row < 10 ? "border-accent bg-accent-bg text-accent-fg" : shineOfRight(null, row).replace("won", "right-burns");

const SPARKS = [
  { left: "14%", top: "26%" },
  { left: "84%", top: "24%" },
  { left: "80%", top: "76%" },
  { left: "17%", top: "78%" },
  { left: "50%", top: "12%" },
  { left: "50%", top: "90%" },
];

export function Sparks() {
  return SPARKS.map((at, i) => (
    <svg
      key={i}
      viewBox="-10 -10 20 20"
      aria-hidden
      style={{ ...at, animationDelay: `${i * 0.06}s` }}
      className="spark pointer-events-none absolute -m-[11px] h-[22px] w-[22px]"
    >
      <path d="M0-10Q1-1 10 0Q1 1 0 10Q-1 1-10 0Q-1-1 0-10Z" />
    </svg>
  ));
}

export function PrizeLabel({ prize }: { prize: Earned }) {
  return (
    <p
      className={`${metalOf(prize)} pointer-events-none absolute -top-[11px] left-4 flex h-[22px] items-center gap-1.5 rounded-full border border-current bg-surface px-2.5 text-xs font-semibold`}
    >
      {prize.life ? (
        <span className="flex items-center gap-0.5">
          +1
          <svg viewBox="0 0 24 24" role="img" aria-label="life" className="h-3 w-3 fill-current">
            <path d={HEART} />
          </svg>
        </span>
      ) : null}
      {prize.seconds > 0 ? <span>+{prize.seconds} sec</span> : null}
    </p>
  );
}

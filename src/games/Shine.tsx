// A question worth more than a point shines until it is answered: gold when it
// wins a life back, silver when it wins time. `shineOf` goes on the card, the
// class `metal` on the characters in it. The label sits on the card's top edge,
// where no word reaches.

import type { Earned } from "./earned.ts";
import { HEART } from "./LivesLeft.tsx";

export const shineOf = (prize: Earned | null): string =>
  !prize ? "" : prize.life ? "shiny gold" : "shiny silver";

const SPARKS = [
  { left: "18%", top: "30%" },
  { left: "78%", top: "28%" },
  { left: "72%", top: "72%" },
  { left: "25%", top: "76%" },
];

export function Sparks() {
  return SPARKS.map((at, i) => (
    <svg
      key={i}
      viewBox="-10 -10 20 20"
      aria-hidden
      style={{ ...at, animationDelay: `${i * 0.33}s` }}
      className="spark pointer-events-none absolute h-5 w-5"
    >
      <path d="M0-10Q1-1 10 0Q1 1 0 10Q-1 1-10 0Q-1-1 0-10Z" />
    </svg>
  ));
}

export function PrizeLabel({ prize }: { prize: Earned }) {
  return (
    <p
      className={`${shineOf(prize)} pointer-events-none absolute -top-[11px] right-4 flex h-[22px] items-center gap-1.5 rounded-full border bg-surface px-2.5 text-xs font-semibold`}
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

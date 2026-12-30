// "7×": right answers in a row, from 5. Goes after the card, in a `relative` box of
// its size: the number is on the top right corner, the fire around it. With
// `beside`, only the number, to the right of the text in the box.

import { useLayoutEffect, useRef, useState } from "react";
import { stageOf } from "../../fire/stages.ts";
import { NUMBER_ROOM, ROOM, StreakAnimation } from "./StreakAnimation.ts";

const animation = new StreakAnimation();
const LOOK = [
  "",
  "bg-surface shadow-[inset_0_0_0_1.5px_var(--fire-3)] text-[var(--fire-text)]",
  "text-[var(--on-fire)]",
  "text-[var(--on-beam)]",
  "text-[var(--on-star)]",
];
const past = (room: number) => ({ inset: -room, width: `calc(100% + ${2 * room}px)`, height: `calc(100% + ${2 * room}px)` });

export function Streak({ row, beside = false }: { row: number; beside?: boolean }) {
  const card = useRef<HTMLCanvasElement>(null);
  const number = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState(row); // after a miss still the row before, until it has fallen off
  if (row >= 5 && shown !== row) setShown(row);
  const stage = stageOf(shown);
  useLayoutEffect(() => {
    animation.set(row, card.current, number.current);
  }, [row]);
  useLayoutEffect(() => () => animation.leave(), []);
  return (
    <>
      {beside ? null : (
        <canvas
          ref={card}
          aria-hidden="true"
          style={past(ROOM)}
          className={`pointer-events-none absolute max-w-none ${row >= 10 ? "streak-around" : ""}`}
        />
      )}
      {stage ? (
        <span
          role="img"
          aria-label={`${shown} in a row`}
          data-streak={stage}
          onAnimationEnd={() => setShown(0)}
          className={`pointer-events-none absolute flex items-center rounded-full font-extrabold tabular-nums tracking-tight ${LOOK[stage]} ${
            beside
              ? `left-full top-1/2 -mt-3 ml-1.5 h-6 pr-2 text-sm ${stage === 1 ? "pl-[21px]" : "pl-2"}`
              : `-top-[19px] right-3.5 h-[38px] pr-3 text-[22px] ${stage === 1 ? "pl-[33px]" : "pl-3"}`
          } ${row < 5 ? "streak-out" : ""}`}
        >
          <canvas ref={number} aria-hidden="true" style={past(NUMBER_ROOM)} className="absolute max-w-none" />
          <span className="relative">{shown}×</span>
        </span>
      ) : null}
    </>
  );
}

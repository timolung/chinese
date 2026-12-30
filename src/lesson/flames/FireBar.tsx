// The progress bar of a lesson, and the fire on it. Without a fire it is only the
// sage bar, and nothing runs.

import { useEffect, useRef } from "react";
import { lessMotion } from "../../tap/lessMotion.ts";
import { fireOf, stageOf, type SavedFire } from "../fire.ts";
import { FireAnimation, ROOM } from "./FireAnimation.ts";
import { sendSpark } from "./sendSpark.ts";

const animation = new FireAnimation();
const TEXT = ["", "text-[var(--fire-text)]", "text-[var(--fire-text)]", "text-[var(--beam-text)]", "text-[var(--gold-text)]"];

export function FireBar({ lessonId, fire, progress }: { lessonId: string; fire?: SavedFire; progress: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const { row } = fireOf(fire);
  const stage = stageOf(row);
  useEffect(() => {
    const on = canvas.current!;
    animation.attach(on, lessonId);
    return () => animation.detach(on);
  }, [lessonId]);
  useEffect(() => {
    if (!animation.set(row, progress) || lessMotion()) return;
    count.current?.animate({ transform: ["scale(1.4)", "scale(1)"] }, { duration: 300, easing: "ease-out" });
    const { left, width, bottom } = canvas.current!.getBoundingClientRect();
    sendSpark(left + ROOM.side + (width - 2 * ROOM.side) * progress, bottom - ROOM.below - 12, stage, () => animation.feed());
  }, [row, progress, stage]);
  return (
    <div className="relative h-1 rounded-full bg-border">
      <div
        className={`h-full rounded-full bg-accent duration-200 motion-safe:transition-[width] ${stage ? "invisible" : ""}`}
        style={{ width: `${progress * 100}%` }}
      />
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute -bottom-[18px] -left-4 h-24 w-[calc(100%+2rem)]" />
      {stage ? (
        <span
          ref={count}
          data-stage={stage}
          // On the side where the flame isn't.
          className={`fire-count pointer-events-none absolute text-lg font-bold leading-none tabular-nums ${TEXT[stage]} ${stage > 1 ? "bottom-[23px]" : "bottom-3.5"} ${progress > 0.55 ? "left-0 origin-left" : "right-0 origin-right"}`}
        >
          {row} in a row
        </span>
      ) : null}
    </div>
  );
}

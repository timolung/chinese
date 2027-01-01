// The progress bar of a part of a lesson, and the fire on it. Without a fire it is only the
// sage bar, and nothing runs. All of it moves when the spark of an answer lands.

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { lessMotion } from "../../tap/lessMotion.ts";
import { fireOf, stageOf, type SavedFire } from "../fire.ts";
import { FireAnimation, ROOM } from "./FireAnimation.ts";
import { Landing } from "./landing.ts";
import { sendSpark } from "./sendSpark.ts";

const animation = new FireAnimation();
const landing = new Landing();
const TEXT = ["", "text-[var(--fire-text)]", "text-[var(--fire-text)]", "text-[var(--beam-text)]", "text-[var(--star-text)]"];

// lessonId: with the part, so that a new one starts empty instead of running back.
export function FireBar({ lessonId, fire, progress }: { lessonId: string; fire?: SavedFire; progress: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const now = fireOf(fire).row;
  const shown = useSyncExternalStore(landing.subscribe, landing.get);
  const { row, share } = shown?.lesson === lessonId ? shown : { row: now, share: progress };
  const stage = stageOf(row);
  useLayoutEffect(() => {
    landing.goTo({ lesson: lessonId, row: now, share: progress }, (from, onLand) => {
      if (lessMotion()) return false;
      const { left, width, bottom } = canvas.current!.getBoundingClientRect();
      return sendSpark(left + ROOM.side + (width - 2 * ROOM.side) * from.share, bottom - ROOM.below, stageOf(now), onLand);
    });
  }, [lessonId, now, progress]);
  useEffect(() => {
    const on = canvas.current!;
    animation.attach(on, lessonId);
    return () => animation.detach(on);
  }, [lessonId]);
  useEffect(() => {
    if (!animation.set(row, share) || lessMotion()) return;
    count.current?.animate({ transform: ["scale(1.4)", "scale(1)"] }, { duration: 300, easing: "ease-out" });
  }, [row, share]);
  return (
    <div className="relative h-1 rounded-full bg-border">
      <div
        className={`h-full rounded-full bg-accent duration-200 motion-safe:transition-[width] ${stage ? "invisible" : ""}`}
        style={{ width: `${share * 100}%` }}
      />
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute -bottom-[42px] -left-4 h-[120px] w-[calc(100%+2rem)]" />
      {stage ? (
        <span
          ref={count}
          data-stage={stage}
          // Always on the right: the tip of the flame may pass behind it.
          className={`fire-count pointer-events-none absolute bottom-3.5 right-0 origin-right text-sm font-bold leading-none tabular-nums ${TEXT[stage]}`}
        >
          {row} in a row
        </span>
      ) : null}
    </div>
  );
}

// The word on its way down. It moves a little on every frame drawn, and that is
// also the clock: `elapsed` reads it. No browser animation, whose time runs on
// while a phone has the app asleep, or which it may drop.

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

const LONGEST_FRAME = 100; // ms; any longer and the app was asleep or stuck

export type FallHandle = { elapsed: () => number };

export function FallingWord({
  text,
  chinese,
  pinyin,
  ms,
  paused,
  result,
  shiny,
  onLand,
  ref,
}: {
  text: string;
  chinese: boolean; // or English
  pinyin: string; // shown once answered
  ms: number;
  paused: boolean;
  result: "right" | "wrong" | null; // null = not answered yet
  shiny: boolean;
  onLand: () => void;
  ref: Ref<FallHandle>;
}) {
  const track = useRef<HTMLDivElement>(null);
  const fallen = useRef(0); // ms
  const land = useRef(onLand);
  useEffect(() => {
    land.current = onLand;
  });

  useImperativeHandle(ref, () => ({ elapsed: () => fallen.current }));

  const still = paused || result !== null;
  useEffect(() => {
    if (still) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function step() {
      const now = performance.now();
      fallen.current = Math.min(ms, fallen.current + Math.min(LONGEST_FRAME, now - last));
      last = now;
      track.current!.style.transform = `translateY(${(fallen.current / ms) * 100}%)`;
      // If the game was just paused, it lands when it goes on.
      if (fallen.current === ms) land.current();
      else frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [ms, still]);

  return (
    // As tall as the area minus the word, so 100% puts it on the floor.
    <div ref={track} data-fall={ms} className="absolute inset-x-0 bottom-20 top-0">
      <div
        className={
          "flex h-20 flex-col items-center justify-center " +
          (result === "right" ? "text-accent" : result === "wrong" ? "text-[var(--warn)]" : "")
        }
      >
        <span
          className={
            (shiny ? "metal " : "") +
            (chinese
              ? `zh whitespace-nowrap leading-tight ${text.length > 5 ? "text-3xl" : "text-5xl"}`
              : `line-clamp-2 px-4 text-center leading-tight ${text.length > 24 ? "text-lg" : "text-2xl"}`)
          }
        >
          {text}
        </span>
        <span className={`text-sm ${result ? "" : "invisible"}`}>{pinyin}</span>
      </div>
    </div>
  );
}

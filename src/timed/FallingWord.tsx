// The word on its way down, and the clock: `elapsed` reads how far it is. There
// is no pause, as that would be time to look the word up: leave the app and it
// goes on by the time of day, landing once you are back. No browser animation,
// which a phone may drop or restart while the app is asleep.

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

export type FallHandle = { elapsed: () => number };

export function FallingWord({
  text,
  chinese,
  pinyin,
  ms,
  result,
  shiny,
  onLand,
  ref,
}: {
  text: string;
  chinese: boolean; // or English
  pinyin: string; // shown once answered
  ms: number;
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

  const answered = result !== null;
  useEffect(() => {
    if (answered) return;
    const start = Date.now();
    let frame = requestAnimationFrame(function step() {
      fallen.current = Math.min(ms, Math.max(fallen.current, Date.now() - start));
      track.current!.style.transform = `translateY(${(fallen.current / ms) * 100}%)`;
      if (fallen.current === ms) land.current();
      else frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [ms, answered]);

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
        <span className={`by-metal text-sm ${result ? "" : "invisible"}`}>{pinyin}</span>
      </div>
    </div>
  );
}

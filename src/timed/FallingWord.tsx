// The word on its way down. The fall itself is the clock: `elapsed` reads it,
// so pausing the fall also stops the time.

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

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
  const fall = useRef<Animation | null>(null);
  const land = useRef(onLand);
  useEffect(() => {
    land.current = onLand;
  });

  useImperativeHandle(ref, () => ({
    elapsed: () => Math.min(ms, Number(fall.current?.currentTime ?? 0)),
  }));

  useEffect(() => {
    const a = track.current!.animate(
      { transform: ["translateY(0)", "translateY(100%)"] },
      { duration: ms, fill: "forwards" },
    );
    a.onfinish = () => land.current();
    fall.current = a;
    return () => a.cancel();
  }, [ms]);

  const still = paused || result !== null;
  useEffect(() => {
    const a = fall.current;
    if (!a || a.playState === "finished") return;
    if (still) a.pause();
    else a.play();
  }, [still]);

  return (
    // As tall as the area minus the word, so 100% puts it on the floor.
    <div ref={track} className="absolute inset-x-0 bottom-20 top-0">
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

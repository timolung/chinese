// "2 readings": a clay tag beside the pinyin of a word said more than one
// way (地 dì / de), so the other reading under the meanings isn't missed.
// Tapped, it lists each reading with one short meaning; the next tap anywhere
// closes it. Nothing for a word with one reading.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useVocab } from "../data/useVocab.ts";
import { useWordReadings, type WordReading } from "./useWordReadings.ts";

export function ReadingsTag({ word }: { word: string }) {
  const others = useWordReadings()?.[word];
  const usual = useVocab().find((v) => v.simplified === word);
  const [openFor, setOpenFor] = useState<string | null>(null);
  if (!others?.length) return null;
  const open = openFor === word;
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpenFor(open ? null : word);
        }}
        // The ::after makes it 44 px high to the finger.
        className="relative whitespace-nowrap rounded-sm border border-highlight-border bg-highlight-bg px-1.5 py-0.5 text-xs text-highlight after:absolute after:-inset-x-1 after:-inset-y-3"
      >
        {others.length + 1} readings
      </button>
      {open ? (
        <ReadingsList readings={usual ? [usual, ...others] : others} onClose={() => setOpenFor(null)} />
      ) : null}
    </span>
  );
}

const EDGE = 28; // px kept free beside it, inside a sheet's own padding

function ReadingsList({ readings, onClose }: { readings: WordReading[]; onClose: () => void }) {
  const list = useRef<HTMLUListElement>(null);
  // Under the tag, moved left as far as it takes to fit on the screen.
  useLayoutEffect(() => {
    const over = list.current!.getBoundingClientRect().right - (document.documentElement.clientWidth - EDGE);
    if (over > 0) list.current!.style.left = `${-over}px`;
  }, []);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      // The tag closes it by itself.
      if (!list.current?.parentElement?.contains(e.target as Node)) close.current();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, []);
  return (
    <ul
      ref={list}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="absolute left-0 top-full z-20 mt-2 w-max max-w-[min(17rem,calc(100vw-3.5rem))] grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 rounded-md border border-border bg-surface-raised px-3 py-2 text-left text-sm text-text shadow-md"
    >
      {readings.map((r) => (
        <li key={r.pinyin} className="contents">
          <span className="font-pinyin font-medium">{r.pinyin}</span>
          <span className="line-clamp-2 text-text-muted">{r.english[0]}</span>
        </li>
      ))}
    </ul>
  );
}

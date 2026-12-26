// Picking a day on a chart: tap or drag, hover, or arrow keys. A touch stays
// picked after the finger lifts, until a tap outside the chart.
//
// The chart needs `touch-action: pan-y`: the browser then keeps vertical swipes
// for scrolling and cancels the pointer. iPhones can cancel a tap too, report it
// as a mouse, or send only its click, so none of these may clear the pick.

import { useEffect, useRef, useState } from "react";
import { dayAt, type DayLayout } from "./chartDay.ts";

const SCROLLED = 10; // px the page moves before a touch counts as scrolling

const isHover = (e: React.PointerEvent) =>
  e.pointerType === "mouse" && window.matchMedia("(hover: hover)").matches;

export function useDayPick(days: string[], layout: DayLayout) {
  const ref = useRef<HTMLDivElement>(null);
  // The day itself: a sync can add older days, which moves the positions.
  const [picked, setPicked] = useState<string | null>(null);
  const before = useRef<{ picked: string | null; scrollY: number }>({ picked: null, scrollY: 0 });
  const index = picked === null ? -1 : days.indexOf(picked);

  useEffect(() => {
    if (picked === null) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setPicked(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [picked]);

  function pickAt(e: React.MouseEvent<HTMLElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    setPicked(days[dayAt((e.clientX - box.left) / box.width, days.length, layout)]);
  }

  // Puts the pick back if the page scrolls now.
  function undoIfScrolling() {
    const { picked, scrollY } = before.current;
    const stop = () => window.removeEventListener("scroll", check);
    const check = () => {
      if (Math.abs(window.scrollY - scrollY) < SCROLLED) return;
      setPicked(picked);
      stop();
    };
    window.addEventListener("scroll", check, { passive: true });
    window.setTimeout(stop, 1000);
    check();
  }

  const handlers = {
    onClick: pickAt,
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType === "mouse" || !e.isPrimary) return;
      before.current = { picked, scrollY: window.scrollY };
      pickAt(e);
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (isHover(e) || e.currentTarget.hasPointerCapture(e.pointerId)) pickAt(e);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLElement>) => {
      if (e.isPrimary) undoIfScrolling();
    },
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => {
      if (isHover(e)) setPicked(null);
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      const last = days.length - 1;
      const from = index < 0 ? days.length : index; // the first press picks the last day
      const to = {
        ArrowLeft: Math.max(0, from - 1),
        ArrowRight: Math.min(last, from + 1),
        Home: 0,
        End: last,
      }[e.key];
      if (to !== undefined) setPicked(days[to]);
      else if (e.key === "Escape") setPicked(null);
      else return;
      e.preventDefault();
    },
  };

  return { ref, index, handlers };
}

// Keeps the browser from taking a drag on `ref` for scrolling: one that starts
// sideways, or any after holding still for a moment. A quick swipe up or down
// still scrolls. `touch-action` alone is not enough: iPhones can miss it on the
// first touch.

import { useEffect, type RefObject } from "react";

const HOLD_MS = 200;

export function useClaimDrags(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let start = { x: 0, y: 0, time: 0 };
    let isOurs: boolean | null = null; // null: not known until the finger moves

    const onStart = (e: TouchEvent) => {
      const { clientX: x, clientY: y } = e.touches[0];
      start = { x, y, time: e.timeStamp };
      isOurs = e.touches.length > 1 ? false : null; // two fingers zoom
    };
    const onMove = (e: TouchEvent) => {
      if (isOurs === null) {
        const dx = Math.abs(e.touches[0].clientX - start.x);
        const dy = Math.abs(e.touches[0].clientY - start.y);
        isOurs = e.timeStamp - start.time > HOLD_MS || dx > dy;
      }
      if (isOurs && e.cancelable) e.preventDefault();
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false }); // React's are passive
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
    };
  }, [ref]);
}

// The time left in a round. Stops for the moment after a right answer. Time that
// is earned shows next to it for a moment.

import { useLayoutEffect, useRef, useState } from "react";
import { BONUS_MS } from "./round.ts";

export function Clock({
  left, // ms, from when this or `running` changes
  running,
  earned,
  onEnd,
}: {
  left: number;
  running: boolean;
  earned: number; // ms in this round so far
  onEnd: () => void;
}) {
  const [passed, setPassed] = useState(0);
  const end = useRef(onEnd);
  end.current = onEnd;

  // Before painting, or the old time passed would show against the new time left.
  useLayoutEffect(() => {
    setPassed(0);
    if (!running) return;
    const start = performance.now();
    const t = setInterval(() => {
      const now = performance.now() - start;
      setPassed(now);
      if (now >= left) end.current();
    }, 100);
    return () => clearInterval(t);
  }, [left, running]);

  const seconds = Math.ceil(Math.max(0, left - passed) / 1000);
  return (
    <span
      role="timer"
      className={`relative font-display text-xl tabular-nums ${seconds <= 10 ? "text-[var(--warn)]" : "text-text"}`}
    >
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      {earned > 0 ? (
        <span
          key={earned}
          aria-hidden="true"
          className="earned pointer-events-none absolute left-full top-0 pl-1 text-base text-accent"
        >
          +{BONUS_MS / 1000}
        </span>
      ) : null}
    </span>
  );
}

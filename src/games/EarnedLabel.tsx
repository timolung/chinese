// "+5 sec", "+1 life" or both, rising from the answer that earned it. One
// label for both, so they never cover each other. It lies over the page, as the
// answer can be gone before the label is.

import { useState } from "react";
import type { Earned } from "./earned.ts";

type Shown = Earned & { x: number; y: number; id: number };

export function useEarnedLabel() {
  const [shown, setShown] = useState<Shown | null>(null);
  return {
    showEarned: (earned: Earned, tapped: Element) => {
      const { left, width, top } = tapped.getBoundingClientRect();
      setShown({ ...earned, x: left + width / 2, y: top, id: performance.now() });
    },
    earnedLabel: (
      <div role="status">
        {shown ? (
          <p
            key={shown.id}
            onAnimationEnd={() => setShown(null)}
            style={{ left: shown.x, top: shown.y }}
            className="earned pointer-events-none fixed z-40 whitespace-nowrap rounded-xl border border-accent bg-accent-bg px-3 py-1 text-center text-base font-semibold leading-6 text-accent-fg shadow-md"
          >
            {shown.seconds > 0 ? <span className="block">+{shown.seconds} sec</span> : null}
            {shown.life ? <span className="block">+1 life</span> : null}
          </p>
        ) : null}
      </div>
    ),
  };
}

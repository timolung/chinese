// Panda for a lesson with everything right: with shades, and on fire when perfect. Tap it for a short message that
// fades away. Sits at the right edge of its row, so the message opens leftward.

import { useState } from "react";
import { AwardPanda } from "../panda/AwardPanda.tsx";
import type { Award } from "./lessonResults.ts";

const TEXT: Record<Award, string> = { perfect: "Perfect lesson!", great: "Great lesson!" };

export function AwardBadge({ award }: { award: Award | null | undefined }) {
  const [taps, setTaps] = useState(0); // 0 = message hidden
  if (!award) return null;
  const text = TEXT[award];
  return (
    <span className="relative z-20 block shrink-0">
      <button
        type="button"
        aria-label={text}
        onClick={() => setTaps((n) => n + 1)}
        className="flex h-11 w-11 items-center justify-center text-2xl transition-transform"
      >
        <AwardPanda fire={award === "perfect"} className="w-10" />
      </button>
      {taps > 0 ? (
        <span
          key={taps}
          role="status"
          onAnimationEnd={() => setTaps(0)}
          className="animate-award pointer-events-none absolute right-0 top-full whitespace-nowrap rounded-full border border-accent-border bg-accent-bg px-3 py-1 text-sm font-medium text-accent-fg shadow-md"
        >
          {text}
        </span>
      ) : null}
    </span>
  );
}

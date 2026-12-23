// Emoji for a lesson with everything right. Tap it for a short message that
// fades away. Sits at the right edge of its row, so the message opens leftward.

import { useState } from "react";
import type { Award } from "./lessonResults.ts";

const AWARDS: Record<Award, { emoji: string; text: string }> = {
  perfect: { emoji: "🎆", text: "Perfect lesson!" },
  great: { emoji: "🔥", text: "Great lesson!" },
};

export function AwardBadge({ award }: { award: Award | null | undefined }) {
  const [taps, setTaps] = useState(0); // 0 = message hidden
  if (!award) return null;
  const { emoji, text } = AWARDS[award];
  return (
    <span className="relative z-20 block shrink-0">
      <button
        type="button"
        aria-label={text}
        onClick={() => setTaps((n) => n + 1)}
        className="flex h-11 w-11 items-center justify-center text-2xl transition-transform active:scale-90"
      >
        {emoji}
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

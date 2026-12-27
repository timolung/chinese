// Perfect and great lesson counts, in a row after the tile passed in. Tap one
// for what it means; the message fades away by itself.

import { useState, type ReactNode } from "react";
import { AwardPanda } from "../panda/AwardPanda.tsx";

const AWARDS = {
  perfect: { label: "Perfect", text: "Everything right, including translations!" },
  great: { label: "Great", text: "Everything right, except translations!" },
};
type Award = keyof typeof AWARDS;

export function AwardTiles({
  counts,
  children,
}: {
  counts: Record<Award, number>;
  children: ReactNode;
}) {
  // taps restarts the animation when a tile is tapped again.
  const [open, setOpen] = useState<{ award: Award; taps: number } | null>(null);
  return (
    <div className="relative">
      <div className="grid grid-cols-3 gap-2">
        {children}
        {(["perfect", "great"] as const).map((award) => (
          <button
            key={award}
            type="button"
            onClick={() => setOpen((o) => ({ award, taps: (o?.taps ?? 0) + 1 }))}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-left text-text transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0"
          >
            <span className="block text-xs uppercase tracking-wide opacity-(--faded)">
              {AWARDS[award].label}
            </span>
            <span className="flex items-center gap-1.5 font-display text-2xl font-medium">
              {counts[award].toLocaleString()}
              <AwardPanda fire={award === "perfect"} className="w-7" />
            </span>
          </button>
        ))}
      </div>
      {open ? (
        <div className="pointer-events-none absolute inset-x-0 top-full z-20 mt-2 flex justify-center">
          <span
            key={open.taps}
            role="status"
            onAnimationEnd={() => setOpen(null)}
            style={{ animationDuration: "3s" }}
            className="animate-award rounded-full border border-accent-border bg-accent-bg px-4 py-1.5 text-center text-sm font-medium text-accent-fg shadow-md"
          >
            {AWARDS[open.award].text}
          </span>
        </div>
      ) : null}
    </div>
  );
}

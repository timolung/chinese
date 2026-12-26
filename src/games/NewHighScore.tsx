// Top of a game's results when it beat the high score.

import type { ReactNode } from "react";
import { Rings } from "../tap/Rings.tsx";

export function NewHighScore({ score, children }: { score: number; children: ReactNode }) {
  return (
    // Clipped, so the rings never widen the page.
    <div className="space-y-3 overflow-x-clip pt-8 text-center">
      <div className="flex justify-center">
        <Rings>
          <span className="flex h-24 w-24 items-center justify-center font-display text-6xl font-medium tabular-nums text-mark">
            {score}
          </span>
        </Rings>
      </div>
      <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">New high score</h1>
      <p className="text-sm text-text-muted">{children}</p>
    </div>
  );
}

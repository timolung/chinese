// The lives left, as a row of dots.

import { LIVES } from "./lives.ts";

export function LivesLeft({ left }: { left: number }) {
  return (
    <span role="img" aria-label={`${left} of ${LIVES} lives left`} className="flex gap-1.5">
      {Array.from({ length: LIVES }, (_, i) => (
        <span
          key={i}
          className={`h-3 w-3 rounded-full border ${i < left ? "border-accent bg-accent" : "border-text-dim"}`}
        />
      ))}
    </span>
  );
}

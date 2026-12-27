// The lives left, as a row of dots. One that comes back grows in with a bounce.

import { LIVES } from "./lives.ts";

export function LivesLeft({ left }: { left: number }) {
  return (
    <span role="img" aria-label={`${left} of ${LIVES} lives left`} className="flex gap-1.5">
      {Array.from({ length: LIVES }, (_, i) => (
        <span
          key={i}
          className={`relative h-3 w-3 rounded-full border ${i < left ? "border-accent" : "border-text-dim"}`}
        >
          <span
            className={
              "absolute -inset-px rounded-full bg-accent transition-transform motion-reduce:transition-none " +
              (i < left ? "duration-500 ease-[cubic-bezier(0.3,3.5,0.5,1)]" : "scale-0 duration-200")
            }
          />
        </span>
      ))}
    </span>
  );
}

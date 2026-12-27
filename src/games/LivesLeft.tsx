// The lives left, as a row of hearts. One that comes back grows in with a bounce.

import { LIVES } from "./lives.ts";

export const HEART = "M12 20.6C5.4 15.8 2.4 12.4 2.4 8.7A5 5 0 0 1 12 6.8A5 5 0 0 1 21.6 8.7C21.6 12.4 18.6 15.8 12 20.6Z";

export function LivesLeft({ left }: { left: number }) {
  return (
    <span role="img" aria-label={`${left} of ${LIVES} lives left`} className="flex gap-1">
      {Array.from({ length: LIVES }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" strokeWidth="2" strokeLinejoin="round" className="h-[18px] w-[18px] overflow-visible">
          <path d={HEART} fill="none" className={i < left ? "stroke-mark" : "stroke-text-dim"} />
          <path
            d={HEART}
            className={
              "origin-center fill-mark stroke-mark transition-transform motion-reduce:transition-none " +
              (i < left ? "duration-500 ease-[cubic-bezier(0.3,3.5,0.5,1)]" : "scale-0 duration-200")
            }
          />
        </svg>
      ))}
    </span>
  );
}

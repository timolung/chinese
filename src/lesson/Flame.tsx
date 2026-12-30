// The fire at the tip of a lesson's bar. Every right answer makes it a bit
// bigger: first an ember, then a flame with a bright core from level 1.

import { useEffect, useRef } from "react";
import { lessMotion } from "../tap/lessMotion.ts";
import { isBlazing, neededFrom, TOP_LEVEL, type Fire } from "./fire.ts";

const SITE_HEADER = 64; // px at the top of the screen that hide what is under them
const HEIGHT = [5, 15, 19, 24, 30, 37]; // at the start of each level

function heightOf({ level, toward }: Fire): number {
  const next = HEIGHT[level + 1] ?? HEIGHT[level];
  return HEIGHT[level] + ((next - HEIGHT[level]) * toward) / neededFrom(level);
}

// The fire as it was last seen growing. A long exercise scrolls down to its
// answer, away from the bar; then the fire grows at the top of the next one.
let seen: Fire | null = null;

export function Flame({ fire }: { fire: Fire }) {
  const { level, toward, row = 0 } = fire;
  const blazing = isBlazing(fire);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const now = { level, toward, row };
    if (!seen || row <= (seen.row ?? 0) || lessMotion()) {
      seen = now;
      return;
    }
    const was = seen;
    const inView = () => {
      const y = box.current?.getBoundingClientRect().bottom ?? 0;
      return y > SITE_HEADER && y < innerHeight;
    };
    // The next exercise first scrolls to its top.
    const frame = requestAnimationFrame(() => {
      if (!inView()) return;
      const size = isBlazing(now) && !isBlazing(was) ? 1.7 : level > was.level ? 1.45 : 1.25;
      const grow = box.current!.animate(
        { transform: ["scale(1)", `scale(${size})`, "scale(1)"] },
        { duration: size === 1.7 ? 650 : 350, easing: "ease-out" },
      );
      grow.onfinish = () => {
        if (inView()) seen = now;
      };
    });
    return () => cancelAnimationFrame(frame);
  }, [level, toward, row]);

  if (!level && !toward) return null;
  const height = heightOf(fire);
  return (
    <span ref={box} className="absolute -bottom-[3px] right-0 block origin-bottom">
      <svg
        role="img"
        aria-label={
          level
            ? `Fire level ${level} of ${TOP_LEVEL}${blazing ? `, ${row} right in a row` : ""}`
            : `Fire lights in ${neededFrom(0) - toward}`
        }
        className={`${level ? "lesson-flame" : "lesson-ember"} ${blazing ? "lesson-blazing" : ""} absolute bottom-0 right-0 translate-x-1/2 overflow-visible`}
        width={height * 0.76}
        height={height}
        viewBox="0 0 24 32"
      >
        <path d="M12 0C13 8 22 11 22 21a10 10 0 0 1-20 0C2 15 6 13 7 8c2 2 3 4 3 7 2-3 3-9 2-15Z" fill="var(--mark)" />
        {level ? (
          <path d="M12.500 13c.5 4 5 5.500 5 10.500a5.500 5.500 0 0 1-11 0c0-3 2-4.500 2.500-6.500 1 1 1.500 2 1.500 3.500 1.500-2 2.200-4.500 2-7.500Z" fill="var(--mark-soft)" />
        ) : null}
      </svg>
    </span>
  );
}

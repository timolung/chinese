import { useEffect, useState } from "react";
import { lessMotion } from "../tap/lessMotion.ts";
import type { Mood } from "./mood.ts";
import { MOVE_MS, MOVES, still, type Pose } from "./moves.ts";

// The pose of a move right now, until it is over.
export function usePose({ move, at }: Mood): Pose {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const t = performance.now();
      setNow(t);
      if (t - at < MOVE_MS) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [at]);
  const pose = MOVES[move](Math.min(MOVE_MS, Math.max(0, now - at)));
  return lessMotion() ? still(pose) : pose;
}

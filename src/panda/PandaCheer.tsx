// A large panda that puts its shades on, for something rare: a perfect lesson,
// a game won. Tap it to see it again.

import { useState } from "react";
import type { Mood } from "./mood.ts";
import { Panda } from "./Panda.tsx";
import { usePose } from "./usePose.ts";

const drop = (wait: number): Mood => ({ move: "drop", at: performance.now() + wait });

export function PandaCheer() {
  const [mood, setMood] = useState(() => drop(400)); // once the page is there
  return (
    <button
      type="button"
      aria-label="Panda with sunglasses"
      onClick={() => setMood(drop(0))}
      className="block h-20 w-20 shrink-0"
    >
      <Panda pose={usePose(mood)} />
    </button>
  );
}

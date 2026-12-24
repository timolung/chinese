// A finished game's average time per right answer, as kept for the speed
// record. Nothing when none were right.

import { averageMs, MIN_RIGHT_FOR_SPEED, seconds } from "./scores.ts";

export function Average({ ms, right }: { ms: number; right: number }) {
  if (right === 0) return null;
  return (
    <>
      {seconds(averageMs(ms, right))} per right answer
      {right < MIN_RIGHT_FOR_SPEED ? ` (a record needs ${MIN_RIGHT_FOR_SPEED} right)` : ""}
    </>
  );
}

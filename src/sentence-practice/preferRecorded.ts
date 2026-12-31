// Favours sentences with a natural recording, without giving up much: every
// sentence passed in is ranked easiest first (rankSentences).

import type { RankedSentence } from "../sentences/rank.ts";
import { hasRecording } from "../sentences/recording.ts";

// Unfamiliar words a recorded sentence may have beyond the easiest one's.
const EXTRA_UNKNOWN = 1;
// Recorded sentences a word needs before only those are used in practice, so
// it doesn't keep getting the same one.
const ENOUGH = 3;

const recorded = (ranked: RankedSentence[]) =>
  ranked.filter((r) => hasRecording(r.sentence.id));

// Lessons: the easiest recorded ones, or else the easiest of all.
export function easiest(
  ranked: RankedSentence[],
  limit: number,
  beginner = false, // the first lessons: easy comes before recorded
): RankedSentence[] {
  if (beginner) {
    const fewest = ranked.filter((r) => r.unknown === ranked[0].unknown);
    if (ranked[0].unknown === 0) return recorded(fewest).length ? recorded(fewest) : fewest;
    // Something is new in all of them, so at least nothing hard.
    const level = Math.min(...fewest.map((r) => r.sentence.lvl));
    return fewest.filter((r) => r.sentence.lvl === level);
  }
  const most = Math.min(ranked[0].unknown + EXTRA_UNKNOWN, limit);
  const [best] = recorded(ranked).filter((r) => r.unknown <= most);
  const pool = best ? recorded(ranked) : ranked;
  return pool.filter((r) => r.unknown === pool[0].unknown);
}

// Practice: any within the limit.
export function withinLimit(ranked: RankedSentence[], limit: number): RankedSentence[] {
  const ok = ranked.filter((r) => r.unknown <= limit);
  const best = recorded(ok);
  return best.length >= ENOUGH ? best : ok;
}

// Which part of a long story is open. Synced, so another device opens the
// story at the same place.

import { useProgress } from "../data/useProgress.ts";
import { readingId, readingOf, updateReading } from "./readingRow.ts";

export function useStoryPart(id: string, count: number) {
  const { data } = useProgress();
  const part = Math.min(readingOf(data[readingId(id)]).part ?? 0, count - 1);
  // Open there next time.
  const save = (next: number) => updateReading(id, (r) => ({ ...r, part: next, of: count }));
  const goTo = (next: number) => {
    save(next);
    window.scrollTo(0, 0);
  };
  return { part, save, goTo };
}

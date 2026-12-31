// Makes a word that went badly in the lesson due tomorrow.

import { getProgress, updateProgress } from "../data/useProgress.ts";
import { dueByTomorrow } from "../review/sm2.ts";
import type { Outcome, Run } from "./engine.ts";
import { reviewTomorrow } from "./schedule.ts";

// id: of its progress, which an older lesson can have under another one.
export function bringBack(run: Run, wordId: string, id: string, outcome: Outcome): void {
  const row = getProgress(id);
  if (row && run.words.some((w) => w.id === wordId && reviewTomorrow(w, outcome)))
    updateProgress(id, (prev) => dueByTomorrow(prev ?? row));
}

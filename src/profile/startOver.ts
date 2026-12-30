// Start over: everything saved goes, except stars on words and the name on the leaderboard.

import {
  batchProgress, eraseProgress, flushProgressNow, getAllProgress, syncError, syncProgressNow, updateProgress,
} from "../data/useProgress.ts";
import { vocabById } from "../data/useVocab.ts";
import { toggleStarred } from "../review/sm2.ts";

// Loads the sheet first, or what another device saved would come back. False if that fails, and
// then nothing is changed.
export async function resetProgress(): Promise<boolean> {
  await syncProgressNow();
  if (syncError()) return false;
  const rows = Object.values(getAllProgress()).filter((row) => !row.id.startsWith("profile:"));
  eraseProgress(rows.map((row) => row.id));
  const starred = rows.filter((row) => row.starred && vocabById().has(row.id)); // a story's means read
  batchProgress(() => starred.forEach(({ id }) => updateProgress(id, (prev) => toggleStarred(prev, id))));
  void flushProgressNow();
  return true;
}

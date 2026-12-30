// Start over: everything saved goes, stars too. Only the name (and the place on the leaderboard) stays.

import { eraseProgress, flushProgressNow, getAllProgress, syncError, syncProgressNow } from "../data/useProgress.ts";

// Loads the sheet first, or what another device saved would come back. False if that fails, and
// then nothing is changed.
export async function resetProgress(): Promise<boolean> {
  await syncProgressNow();
  if (syncError()) return false;
  eraseProgress(Object.keys(getAllProgress()).filter((id) => !id.startsWith("profile:")));
  void flushProgressNow();
  return true;
}

// The name of someone's own profile (Custom URL), as "Shay" is of Shay's. Theirs
// alone: the leaderboard shows the username in "profile:name", never this.

import { readData, writeData } from "./rowData.ts";
import { flushProgressNow, useProgress } from "./useProgress.ts";

const ROW = "profile:label";

// "" = not chosen yet.
export const useOwnProfileName = (): string =>
  readData<{ name?: string }>(useProgress().data[ROW])?.name ?? "";

export function saveOwnProfileName(name: string): void {
  writeData(ROW, { name });
  void flushProgressNow();
}

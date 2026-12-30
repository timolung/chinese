// The name of someone's own profile (Custom URL), as "Shay" is of Shay's. Theirs
// alone: the leaderboard shows the username in "profile:name", never this. Someone
// who has only that username goes by it here too.

import { readData, writeData } from "./rowData.ts";
import { flushProgressNow, useProgress } from "./useProgress.ts";

const ROW = "profile:label";
const USERNAME_ROW = "profile:name";

// "" = not chosen yet.
export function useOwnProfileName(): string {
  const { data } = useProgress();
  const nameIn = (id: string) => readData<{ name?: string }>(data[id])?.name;
  return nameIn(ROW) || nameIn(USERNAME_ROW) || "";
}

export function saveOwnProfileName(name: string): void {
  writeData(ROW, { name });
  void flushProgressNow();
}

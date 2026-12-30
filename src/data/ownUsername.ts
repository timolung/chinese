// The one name of someone with their own profile (Custom URL). (Timo and Shay
// have two: their profile's, and a username for the leaderboard.) The leaderboard
// reads only "profile:name", so until they join, the name is in a row of its own.

import { readData, writeData } from "./rowData.ts";
import { flushProgressNow, useProgress } from "./useProgress.ts";

const ROW = "profile:username";
const ON_LEADERBOARD = "profile:name";

// "" = not chosen yet.
export function useOwnUsername(): string {
  const { data } = useProgress();
  const nameIn = (id: string) => readData<{ name?: string }>(data[id])?.name;
  return nameIn(ON_LEADERBOARD) || nameIn(ROW) || "";
}

// Only for someone who isn't on the leaderboard: there, joining code changes it.
export function saveOwnUsername(name: string): void {
  writeData(ROW, { name });
  void flushProgressNow();
}

// Getting a name on the leaderboard. Whoever logs in with a name gets on by
// itself under that one; anyone but Demo can take another on the Profile page.

import { pullProgress } from "../data/useProgress.ts";
import { fetchBoard } from "./api.ts";
import { cleanName, isAllowedName, nameKey } from "./name.ts";
import { readUsername, saveUsername, type Stats } from "./publicProfile.ts";
import { oneAtATime, publish, sameAccount, tell, type Result } from "./publish.ts";

export type JoinResult =
  | Result
  | { result: "not_allowed" }
  | { result: "cant_check" }; // names can't be loaded; nothing was saved

// The first name, or another instead of it.
export async function takeName(typed: string, stats: Stats): Promise<JoinResult> {
  const name = cleanName(typed);
  return isAllowedName(name) ? take(name, stats) : { result: "not_allowed" };
}

// Only for someone without a name, also after looking at what other devices
// did: they may have another one by now.
export const joinAs = (loginName: string, stats: Stats) => take(loginName, stats, true);

function take(name: string, stats: Stats, onlyFirst = false): Promise<JoinResult> {
  return oneAtATime(async () => {
    const same = sameAccount();
    try {
      const [members] = await Promise.all([fetchBoard(), pullProgress()]);
      if (!same()) return { result: "switched" };
      const mine = readUsername();
      if (mine && onlyFirst) return publish(stats);
      const key = nameKey(name);
      if ((!mine || nameKey(mine.name) !== key) && members.some((m) => nameKey(m.name) === key)) {
        const refused: Result = { result: "refused", code: "name_taken", name };
        if (onlyFirst) tell(refused); // nobody is waiting for the answer
        return refused;
      }
      // The name still listed until this one is accepted.
      const was = mine?.joining ? mine.was : mine?.name;
      saveUsername({ name, joining: true, ...(was ? { was } : {}) });
    } catch {
      return { result: same() ? "cant_check" : "switched" };
    }
    return publish(stats);
  });
}

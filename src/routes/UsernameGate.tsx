// Asks for a username at the first login with your own profile (Custom URL). Not
// dismissible, like the login itself.

import { isLoggedIn, useAuth } from "../data/auth.ts";
import { useOwnUsername } from "../data/ownUsername.ts";
import { useSyncStatus } from "../data/useProgress.ts";
import { UsernameDialog } from "../leaderboard/UsernameDialog.tsx";

export function UsernameGate() {
  const auth = useAuth();
  const name = useOwnUsername();
  // Before that, there may be one in the Sheet, from another device.
  const loaded = useSyncStatus().lastReconcileAt > 0;
  const isNew = isLoggedIn(auth) && auth?.profile === "custom" && loaded && !name;
  return isNew ? <UsernameDialog /> : null;
}

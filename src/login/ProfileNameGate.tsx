// Asks for a profile name at the first login with your own profile (Custom URL).
// Not dismissible, like the login itself.

import { isLoggedIn, useAuth } from "../data/auth.ts";
import { useOwnProfileName } from "../data/ownProfileName.ts";
import { useSyncStatus } from "../data/useProgress.ts";
import { ProfileNameDialog } from "./ProfileNameDialog.tsx";

export function ProfileNameGate() {
  const auth = useAuth();
  const name = useOwnProfileName();
  // Before that, there may be one in the Sheet, from another device.
  const loaded = useSyncStatus().lastReconcileAt > 0;
  const isNew = isLoggedIn(auth) && auth?.profile === "custom" && loaded && !name;
  return isNew ? <ProfileNameDialog /> : null;
}

// Keeps your leaderboard row up to date while you use the app. Mounted
// app-wide, shows nothing, and does nothing for those without a name.

import { useEffect } from "react";
import { isLoggedIn, useAuth } from "../data/auth.ts";
import { useSyncStatus } from "../data/useProgress.ts";
import { keepPublished } from "../leaderboard/keepPublished.ts";
import { useUsername } from "../leaderboard/publicProfile.ts";
import { loginName } from "../login/profiles.ts";
import { useProfileTotals } from "./useProfileTotals.ts";

export function ProfilePublisher() {
  const username = useUsername();
  const auth = useAuth();
  // Before that, totals could be missing whatever other devices did.
  const loaded = useSyncStatus().lastReconcileAt > 0;
  const login = auth ? loginName(auth.profile) : "";
  return (username || login) && loaded && isLoggedIn(auth) ? <Publisher login={login} /> : null;
}

function Publisher({ login }: { login: string }) {
  const { stats } = useProfileTotals(); // new after every progress change
  useEffect(() => keepPublished(stats, login), [stats, login]);
  useEffect(() => () => keepPublished(null), []);
  return null;
}

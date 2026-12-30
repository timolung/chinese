// The name of the profile that is logged in, also of someone's own.

import type { Auth } from "../data/auth.ts";
import { useOwnProfileName } from "../data/ownProfileName.ts";
import { profileLabel } from "./profiles.ts";

export function useProfileLabel(auth: Auth | null): string {
  const own = useOwnProfileName();
  if (!auth) return "";
  return (auth.profile === "custom" && own) || profileLabel(auth.profile);
}

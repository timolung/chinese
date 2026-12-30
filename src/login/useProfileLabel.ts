// The name of the profile that is logged in. Someone's own goes by their username.

import type { Auth } from "../data/auth.ts";
import { useOwnUsername } from "../data/ownUsername.ts";
import { profileLabel } from "./profiles.ts";

export function useProfileLabel(auth: Auth | null): string {
  const own = useOwnUsername();
  if (!auth) return "";
  return (auth.profile === "custom" && own) || profileLabel(auth.profile);
}

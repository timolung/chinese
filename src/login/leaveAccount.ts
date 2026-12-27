// Log out without losing anything: changes not sent yet go to the account they
// belong to first. Best effort: failing to send them doesn't throw.

import { logout } from "../data/auth.ts";
import { flushProgressNow, resetProgressCache } from "../data/useProgress.ts";

export async function leaveAccount(): Promise<void> {
  await flushProgressNow();
  resetProgressCache();
  logout();
}

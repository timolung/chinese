// Under the name of someone's own profile (Custom URL), which has just this one.
// (Timo and Shay change only the leaderboard's: see Membership.tsx.)

import { useState } from "react";
import { useOwnUsername } from "../data/ownUsername.ts";
import { useSyncStatus } from "../data/useProgress.ts";
import type { Stats } from "./publicProfile.ts";
import { UsernameDialog } from "./UsernameDialog.tsx";

export function ChangeUsername({ stats }: { stats: Stats }) {
  const now = useOwnUsername();
  const [isOpen, setIsOpen] = useState(false);
  // Until progress has loaded, they may have another from another device.
  const loaded = useSyncStatus().lastReconcileAt > 0;
  if (!now) return null;
  return (
    <>
      <button
        type="button"
        disabled={!loaded}
        onClick={() => setIsOpen(true)}
        className="-mt-2 block min-h-11 text-xs text-text-muted underline hover:text-accent disabled:opacity-40"
      >
        Change username
      </button>
      {isOpen ? <UsernameDialog now={now} stats={stats} onClose={() => setIsOpen(false)} /> : null}
    </>
  );
}

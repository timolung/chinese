// Once per local day, after the first progress sync, slide in a
// banner with the current streak. Auto-hides; tap to dismiss.

import { useEffect, useState } from "react";
import { isLoggedIn, useAuth } from "../data/auth.ts";
import { useActivity } from "../data/activity.ts";
import { useSyncStatus } from "../data/useProgress.ts";
import { StreakIcon } from "./icons.tsx";

const KEY = "streakBanner.lastShown";
const SHOW_MS = 4000;

function shownToday(today: string): boolean {
  try {
    return localStorage.getItem(KEY) === today;
  } catch {
    return true;
  }
}

export function StreakBanner() {
  const auth = useAuth();
  const { lastReconcileAt } = useSyncStatus();
  const { current, today } = useActivity();
  const [visible, setVisible] = useState(false);
  const [days, setDays] = useState(1);

  const ready = isLoggedIn(auth) && lastReconcileAt > 0;

  useEffect(() => {
    if (!ready || shownToday(today)) return;
    try {
      localStorage.setItem(KEY, today);
    } catch {
      /* ignore */
    }
    setDays(Math.max(current, 1));
    setVisible(true);
    const t = window.setTimeout(() => setVisible(false), SHOW_MS);
    return () => window.clearTimeout(t);
    // Fire once when sync first completes for the day; `current` is
    // read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, today]);

  if (!visible) return null;
  return (
    <button
      type="button"
      onClick={() => setVisible(false)}
      className="animate-streak-in fixed left-1/2 top-[calc(var(--header-h)+0.75rem)] z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded-full border border-highlight-border bg-highlight-bg/95 px-5 py-2.5 shadow-lg backdrop-blur"
    >
      <StreakIcon days={days} />
      <span className="font-display text-lg font-medium text-highlight">
        {days}-day streak
      </span>
      {days === 1 ? (
        <span className="text-xs text-text-muted">Keep it going</span>
      ) : null}
    </button>
  );
}

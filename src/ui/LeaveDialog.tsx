// The dialog for leaveGuard.ts. Mounted once, app-wide.

import { useEffect } from "react";
import { useBlocker } from "react-router-dom";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "./BottomBar.tsx";
import { leaveMessage, shouldAsk } from "./leaveGuard.ts";

export function LeaveDialog() {
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    shouldAsk(currentLocation.pathname, nextLocation),
  );
  const asking = blocker.state === "blocked";
  const stay = blocker.reset;

  useEffect(() => {
    if (!asking) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && stay?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asking, stay]);

  if (!asking) return null;
  return (
    <div
      onClick={stay}
      className="dim fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4"
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-title"
        aria-describedby="leave-message"
        onClick={(e) => e.stopPropagation()}
        className="rise w-full max-w-sm space-y-4 rounded-lg border border-border bg-surface p-5 shadow-xl"
      >
        <div>
          <h2 id="leave-title" className="font-display text-xl font-medium text-text">
            Are you sure you want to leave?
          </h2>
          <p id="leave-message" className="mt-1 text-sm text-text-muted">
            {leaveMessage()}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={blocker.proceed} className={SECONDARY_BUTTON}>
            Leave
          </button>
          <button type="button" autoFocus onClick={stay} className={PRIMARY_BUTTON}>
            Stay
          </button>
        </div>
      </div>
    </div>
  );
}

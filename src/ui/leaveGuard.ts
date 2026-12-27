// "Are you sure?" before leaving a page by accident: a tap on the logo or the
// menu, or the browser's back. A page turns it on by giving a
// message while there is something to lose; LeaveDialog.tsx asks. Buttons that
// are meant to leave skip it by navigating with LEAVE as the state.

import { useEffect } from "react";

export const LEAVE = { leave: true };

let message: string | null = null;
export const leaveMessage = () => message;
// Before a reload that is meant.
export const dropLeaveGuard = () => void (message = null);

export function useLeaveGuard(
  text: string | null, // null: nothing to lose
  // Also ask when the tab is closed or reloaded, in the browser's own words.
  // Phones mostly ignore this.
  { closing = false } = {},
): void {
  useEffect(() => {
    if (!text) return;
    message = text;
    const onClose = (e: BeforeUnloadEvent) => {
      if (message) e.preventDefault();
    };
    if (closing) window.addEventListener("beforeunload", onClose);
    return () => {
      message = null;
      window.removeEventListener("beforeunload", onClose);
    };
  }, [text, closing]);
}

export function shouldAsk(from: string, to: { pathname: string; state: unknown }): boolean {
  const meant = (to.state as { leave?: boolean } | null)?.leave === true;
  return message !== null && !meant && to.pathname !== from;
}

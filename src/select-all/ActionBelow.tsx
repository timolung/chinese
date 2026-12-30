// What a check asks, with its button always in the same place at the bottom of a
// .session-viewport. Only the part above scrolls, when it doesn't fit.

import type { ReactNode } from "react";

export function ActionBelow({ action, children }: { action: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pb-3">{children}</div>
      <div className="pb-thumb flex shrink-0 pt-2">{action}</div>
    </>
  );
}

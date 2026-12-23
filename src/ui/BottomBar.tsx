// Buttons fixed to the bottom of the screen; the page scrolls behind. Leaves
// its own height at the end of the page so nothing stays covered.

import type { ReactNode } from "react";

export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <>
      <div aria-hidden="true" className="h-20" />
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 backdrop-blur">
        <div
          className="mx-auto flex max-w-3xl gap-2 px-4 pt-3"
          style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
        >
          {children}
        </div>
      </div>
    </>
  );
}

const BASE = "flex-1 touch-manipulation rounded-md border py-3 text-sm font-medium ";
export const PRIMARY_BUTTON = BASE + "border-accent-border bg-accent-bg text-accent-fg";
export const SECONDARY_BUTTON = BASE + "border-border bg-surface text-text hover:text-accent";

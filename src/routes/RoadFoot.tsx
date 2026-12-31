// What stays in sight at the foot of the road, where a thumb reaches it: the ways back to the
// lesson to do now and on to the next level, once scrolled away, over the flashcards due.

import type { ReactNode } from "react";

const PILL = "pointer-events-auto min-h-11 rounded-full border px-4 text-sm shadow-md";

export function RoadFoot({ jump, toNow, children }: {
  jump?: { label: string; go: () => void };
  toNow?: () => void;
  children?: ReactNode; // the flashcards
}) {
  return (
    <>
      <div aria-hidden="true" className={children ? "h-40" : "h-16"} />
      <div className="pointer-events-none fixed inset-x-0 bottom-[var(--bar-h)] z-20">
        <div className="mx-auto max-w-md">
          {toNow ? (
            <div className="flex px-3 pb-3">
              {jump ? (
                <button type="button" onClick={jump.go} className={`${PILL} border-border bg-surface text-text`}>
                  {jump.label}
                </button>
              ) : null}
              <button type="button" onClick={toNow}
                className={`${PILL} ml-auto border-transparent bg-[var(--now)] font-medium text-[var(--on-now)]`}>
                Now
              </button>
            </div>
          ) : null}
          {children}
        </div>
      </div>
    </>
  );
}

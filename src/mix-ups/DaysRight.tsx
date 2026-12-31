// How far a pair is: a dot for each day it was right.

import { DAYS } from "./pairs.ts";

export function DaysRight({ before, right }: { before: number; right: boolean | null }) {
  const n = right === null ? before : right ? before + 1 : 0;
  return (
    <p role="status" className="flex items-center gap-1.5 text-sm text-text-muted">
      {Array.from({ length: DAYS }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={`h-3 w-3 rounded-full border border-highlight ${i < n ? "bg-highlight" : ""}`}
        />
      ))}
      <span className="ml-1">
        {right === false
          ? "It starts again, on another day."
          : n === DAYS
            ? `Right on ${DAYS} days. This pair is done.`
            : `Right on ${n} of ${DAYS} days`}
      </span>
    </p>
  );
}

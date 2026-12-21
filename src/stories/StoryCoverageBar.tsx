// Three-segment horizontal bar: Known / Learning / New. Mirrors the
// SRS states — Known = "learned", Learning = "learning", New = any
// word in the story not yet in SRS (no progress row or status=new).

import type { BucketCounts } from "./summaryBuckets.ts";

type Props = {
  counts: BucketCounts;
  learning: number;
  total: number;
};

export function StoryCoverageBar({ counts, learning, total }: Props) {
  const known = counts.known;
  const rest = Math.max(0, total - known - learning);
  const safeTotal = total > 0 ? total : 1;
  const knownPct = (known / safeTotal) * 100;
  const learningPct = (learning / safeTotal) * 100;
  const restPct = (rest / safeTotal) * 100;
  return (
    <div className="space-y-2">
      <div
        role="img"
        aria-label={`${known} known, ${learning} learning, ${rest} new`}
        className="flex h-2 w-full overflow-hidden rounded-sm bg-surface-raised"
      >
        {knownPct > 0 ? (
          <div className="bg-accent" style={{ width: `${knownPct}%` }} />
        ) : null}
        {learningPct > 0 ? (
          <div className="bg-accent/60" style={{ width: `${learningPct}%` }} />
        ) : null}
        {restPct > 0 ? (
          <div className="bg-accent/30" style={{ width: `${restPct}%` }} />
        ) : null}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2 w-2 rounded-sm bg-accent" />
          <span>Known {known}</span>
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2 w-2 rounded-sm bg-accent/60" />
          <span>Learning {learning}</span>
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2 w-2 rounded-sm bg-accent/30" />
          <span>New {rest}</span>
        </li>
      </ul>
    </div>
  );
}

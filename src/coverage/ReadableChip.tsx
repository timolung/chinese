import { READY_PCT, type Score } from "./coverage.ts";

export function ReadableChip({ score }: { score: Score | null }) {
  if (!score) return null;
  return (
    <span
      className={
        "rounded-sm border px-1.5 py-0.5 " +
        (score.pct >= READY_PCT
          ? "border-accent-border bg-accent-bg text-sage-200"
          : "border-border text-text-muted")
      }
    >
      {score.pct}% readable
    </span>
  );
}

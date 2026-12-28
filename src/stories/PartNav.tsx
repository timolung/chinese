// Moves between the parts of a long story.

type Props = { part: number; count: number; goTo: (part: number) => void };

const BUTTON =
  "min-h-11 touch-manipulation rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-muted transition-colors hover:border-accent-border hover:text-accent disabled:opacity-30";

export function PartNav({ part, count, goTo }: Props) {
  if (count < 2) return null;
  return (
    <nav aria-label="Story parts" className="flex items-center justify-between gap-3">
      <button type="button" className={BUTTON} disabled={part === 0} onClick={() => goTo(part - 1)}>
        ← Previous
      </button>
      <span className="text-xs tabular-nums text-text-dim">
        Part {part + 1} of {count}
      </span>
      <button
        type="button"
        className={BUTTON}
        disabled={part === count - 1}
        onClick={() => goTo(part + 1)}
      >
        Next →
      </button>
    </nav>
  );
}

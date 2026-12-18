// Toggle that reveals pinyin over unfamiliar context words.

export function HintButton({
  on,
  count,
  onToggle,
}: {
  on: boolean;
  count: number;
  onToggle: () => void;
}) {
  if (count === 0) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      className={
        "rounded-sm border px-2 py-0.5 text-xs transition-colors " +
        (on
          ? "border-accent-border bg-accent-bg text-accent-fg"
          : "border-border text-text-dim hover:text-accent")
      }
    >
      {on ? "Hide hint" : `Hint (${count})`}
    </button>
  );
}

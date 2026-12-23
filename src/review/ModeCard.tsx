// Tappable tile on the Learn page: one per way to study.

export function ModeCard({
  title,
  hint,
  disabled,
  highlight = false,
  onClick,
}: {
  title: string;
  hint: string;
  disabled: boolean;
  // Green "act now" style, matching Home's resume-review tile.
  highlight?: boolean;
  onClick: () => void;
}) {
  if (highlight) {
    return (
      <button
        disabled={disabled}
        onClick={onClick}
        className="rounded-lg border border-accent-border bg-accent-bg p-5 text-left text-accent-fg transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent hover:shadow-md active:translate-y-0 active:scale-[0.99]"
      >
        <div className="font-display text-lg font-medium">{title}</div>
        <div className="mt-1 text-sm text-sage-200">{hint}</div>
      </button>
    );
  }
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className="group rounded-lg border border-border bg-surface p-5 text-left transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent-border hover:shadow-md active:translate-y-0 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:border-border disabled:hover:shadow-none"
    >
      <div className="font-display text-lg font-medium text-text transition-colors group-enabled:group-hover:text-accent">
        {title}
      </div>
      <div className="mt-1 text-sm text-text-muted">{hint}</div>
    </button>
  );
}

// Chip row for a numeric size setting. Same style as SessionSizePicker.

export function SizeChips({
  options,
  value,
  onChange,
  label = "Size",
}: {
  options: number[];
  value: number;
  onChange: (n: number) => void;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {label ? (
        <span className="mr-1 text-[11px] uppercase tracking-wide text-text-dim">
          {label}
        </span>
      ) : null}
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onChange(opt);
          }}
          aria-current={opt === value}
          className={
            "rounded-sm border px-2 py-0.5 text-[11px] transition-colors duration-200 " +
            (opt === value
              ? "border-accent bg-accent-bg text-accent-fg"
              : "border-border bg-surface text-text-muted hover:border-accent-border hover:text-accent")
          }
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

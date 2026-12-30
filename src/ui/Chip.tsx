type Props = {
  label: string;
  active: boolean;
  onClick: () => void;
  size?: "sm" | "md";
  tall?: boolean; // can be tapped a bit above and below itself, 44 px in all
};

export function Chip({ label, active, onClick, size = "md", tall }: Props) {
  const base = "rounded-sm border transition-colors duration-200";
  const sz = size === "sm" ? "px-2 py-1 text-[11px]" : "px-3 py-1.5 text-xs";
  const state = active
    ? "border-accent bg-accent-bg text-accent-fg"
    : "border-border bg-surface text-text-muted hover:border-accent-border hover:text-accent";
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`${base} ${sz} ${state} ${tall ? "relative after:absolute after:-inset-x-0.5 after:-inset-y-2.5" : ""}`}
    >
      {label}
    </button>
  );
}

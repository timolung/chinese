// Shared chip row for the practice-mode session size.
// Matches the active-chip style used by Stories filters.

import { type SessionSize, useSessionSize } from "./sessionSize.ts";

const OPTIONS: SessionSize[] = [10, 15, 20, 25, 30, "all"];

function label(opt: SessionSize): string {
  return opt === "all" ? "All" : String(opt);
}

export function SessionSizePicker() {
  const { size, setSize } = useSessionSize();
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[11px] uppercase tracking-wide text-text-dim">
        Size
      </span>
      {OPTIONS.map((opt) => {
        const active = opt === size;
        return (
          <button
            key={label(opt)}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSize(opt);
            }}
            aria-current={active}
            className={
              "rounded-sm border px-2 py-0.5 text-[11px] transition-colors duration-200 " +
              (active
                ? "border-accent bg-accent-bg text-accent-fg"
                : "border-border bg-surface text-text-muted hover:border-accent-border hover:text-accent")
            }
          >
            {label(opt)}
          </button>
        );
      })}
    </div>
  );
}

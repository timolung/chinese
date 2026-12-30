// A line above the main button that leads somewhere to go first.

import type { ReactNode } from "react";

export function Banner({ action, onClick, children }: { action: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      data-tap="drop"
      onClick={onClick}
      className="mb-2 flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-[var(--highlight)]/50 bg-[var(--highlight)]/10 px-4 py-2 text-left text-sm text-text"
    >
      <span>{children}</span>
      <span className="shrink-0 text-[var(--highlight)]">{action}</span>
    </button>
  );
}

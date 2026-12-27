// Tappable tile on the Learn page: one per way to study.

import type { ReactNode } from "react";

export function ModeCard({
  title,
  hint,
  disabled,
  highlight = false,
  aside,
  onClick,
}: {
  title: string;
  hint: ReactNode;
  disabled: boolean;
  // Green "act now" style, matching Home's resume-review tile.
  highlight?: boolean;
  // Shown on the right; not with highlight.
  aside?: ReactNode;
  onClick: () => void;
}) {
  if (highlight) {
    return (
      <button
        disabled={disabled}
        onClick={onClick}
        data-tap="drop"
        data-sound="open"
        className="rounded-lg border border-accent-border bg-accent-bg p-5 text-left text-accent-fg transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent hover:shadow-md active:translate-y-0"
      >
        <div className="font-display text-lg font-medium">{title}</div>
        <div className="mt-1 text-sm text-accent-soft">{hint}</div>
      </button>
    );
  }
  const text = (
    <>
      <div className="font-display text-lg font-medium text-text transition-colors group-enabled:group-hover:text-accent">
        {title}
      </div>
      <div className="mt-1 text-sm text-text-muted">{hint}</div>
    </>
  );
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      data-tap="drop"
      data-sound="open"
      className="group flex flex-col rounded-lg border border-border bg-surface p-5 text-left transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent-border hover:shadow-md active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:border-border disabled:hover:shadow-none"
    >
      {aside ? (
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">{text}</div>
          <div className="shrink-0 text-right">{aside}</div>
        </div>
      ) : (
        text
      )}
    </button>
  );
}

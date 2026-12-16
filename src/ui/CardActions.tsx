// Star + known toggles. Both are single buttons that visually flip
// between filled and empty states — no separate "reset" affordance.

import { useRef } from "react";
import { updateProgress, useProgress } from "../data/useProgress.ts";
import { markLearned, resetToNew, toggleStarred } from "../review/sm2.ts";

// Suppress a second rapid click on the same button. iOS Safari
// occasionally fires two clicks for one tap-and-slide gesture, which
// manifests as the state toggling then un-toggling.
const DEBOUNCE_MS = 400;

export function CardActions({ id }: { id: string }) {
  const { data: progress } = useProgress();
  const p = progress[id] ?? null;
  const starred = p?.starred ?? false;
  const isLearned = p?.status === "learned";
  const lastTapAt = useRef<{ star: number; known: number }>({
    star: 0,
    known: 0,
  });

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={(e) => {
          e.stopPropagation();
          const now = Date.now();
          if (now - lastTapAt.current.star < DEBOUNCE_MS) return;
          lastTapAt.current.star = now;
          updateProgress(id, (prev) => toggleStarred(prev, id));
        }}
        aria-label={starred ? "Unstar" : "Star"}
        aria-pressed={starred}
        className={
          "touch-manipulation rounded-sm border px-3 py-1.5 text-sm transition-colors duration-200 " +
          (starred
            ? "border-[var(--highlight)]/60 bg-[var(--highlight)]/20 text-[var(--highlight)]"
            : "border-border bg-surface text-text-muted hover:border-accent-border hover:text-accent")
        }
      >
        {starred ? "★ Starred" : "☆ Star"}
      </button>
      <button
        onClick={(e) => {
          e.stopPropagation();
          const now = Date.now();
          if (now - lastTapAt.current.known < DEBOUNCE_MS) return;
          lastTapAt.current.known = now;
          updateProgress(id, (prev) =>
            isLearned ? resetToNew(prev, id) : markLearned(prev, id),
          );
        }}
        aria-label={isLearned ? "Mark not known" : "Mark known"}
        aria-pressed={isLearned}
        className={
          "touch-manipulation rounded-sm border px-3 py-1.5 text-sm transition-colors duration-200 " +
          (isLearned
            ? "border-accent-border bg-accent-bg text-accent-fg"
            : "border-border bg-surface text-text-muted hover:border-accent-border hover:text-accent")
        }
      >
        {isLearned ? "☑ Known" : "☐ Known"}
      </button>
    </div>
  );
}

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
          "touch-manipulation rounded border px-3 py-1.5 text-sm transition " +
          (starred
            ? "border-amber-700 bg-amber-900/40 text-amber-200"
            : "border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700")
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
          "touch-manipulation rounded border px-3 py-1.5 text-sm transition " +
          (isLearned
            ? "border-emerald-700 bg-emerald-900/40 text-emerald-200"
            : "border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700")
        }
      >
        {isLearned ? "☑ Known" : "☐ Known"}
      </button>
    </div>
  );
}

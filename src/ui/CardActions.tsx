// Star + known + reset-to-new actions, usable from any card view.

import { updateProgress, useProgress } from "../data/useProgress.ts";
import { markLearned, resetToNew, toggleStarred } from "../review/sm2.ts";

export function CardActions({ id }: { id: string }) {
  const { data: progress } = useProgress();
  const p = progress[id] ?? null;
  const starred = p?.starred ?? false;
  const isLearned = p?.status === "learned";

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() =>
          updateProgress(id, (prev) => toggleStarred(prev, id))
        }
        aria-label={starred ? "Unstar" : "Star"}
        className={
          "rounded border px-3 py-1.5 text-sm transition " +
          (starred
            ? "border-amber-700 bg-amber-900/40 text-amber-200"
            : "border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700")
        }
      >
        {starred ? "★ Starred" : "☆ Star"}
      </button>
      {isLearned ? (
        <button
          onClick={() =>
            updateProgress(id, (prev) => resetToNew(prev, id))
          }
          className="rounded border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-sm text-neutral-300 hover:border-neutral-700"
          title="Reset to unlearned"
        >
          ↺ Reset
        </button>
      ) : (
        <button
          onClick={() =>
            updateProgress(id, (prev) => markLearned(prev, id))
          }
          className="rounded bg-emerald-900/60 px-3 py-1.5 text-sm text-emerald-100 hover:bg-emerald-900/80"
        >
          ✓ Known
        </button>
      )}
    </div>
  );
}

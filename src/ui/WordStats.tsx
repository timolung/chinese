// Compact stats strip for a word: difficulty, right/wrong, schedule.
// Shown at the bottom of the word popup and the flashcard.

import { useProgress } from "../data/useProgress.ts";
import { wordStats, type Difficulty } from "./deriveWordStats.ts";

const TONE: Record<Difficulty, string> = {
  easy: "border-[var(--info)]/50 bg-[var(--info)]/15 text-[var(--info)]",
  medium: "border-[var(--highlight)]/50 bg-[var(--highlight)]/15 text-[var(--highlight)]",
  hard: "border-[var(--warn)]/50 bg-[var(--warn)]/15 text-[var(--warn)]",
};

export function WordStats({ id }: { id: string }) {
  const { data: progress } = useProgress();
  const s = wordStats(progress[id]);

  return (
    <div className="space-y-2 rounded-lg border border-border bg-surface p-3 text-xs text-text-muted">
      {!s ? (
        <p className="text-text-dim">Not reviewed yet.</p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <span
              className={`rounded-full border px-2 py-0.5 font-medium capitalize ${TONE[s.difficulty]}`}
            >
              {s.difficulty}
            </span>
            <span>
              <span className="text-[var(--accent)]">{s.right} right</span>
              {" · "}
              <span className="text-[var(--warn)]">{s.wrong} wrong</span>
              {" · "}
              {s.pct}%
            </span>
          </div>
          <div className="flex h-1.5 overflow-hidden rounded-full bg-[var(--warn)]/40">
            <div className="bg-[var(--accent)]" style={{ width: `${s.pct}%` }} />
          </div>
          <div className="flex justify-between text-text-dim">
            <span>{s.last ? `Last reviewed ${s.last}` : ""}</span>
            <span>{s.next ? `Next ${s.next}` : ""}</span>
          </div>
        </>
      )}
    </div>
  );
}

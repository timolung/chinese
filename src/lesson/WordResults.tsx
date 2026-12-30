// Each word of a lesson: misses in the lesson, then its overall flashcard
// record. Most missed first. misses is null for a lesson finished before
// they were saved; the flashcard record still shows.

import { useState } from "react";
import { useProgress } from "../data/useProgress.ts";
import { wordStats } from "../ui/deriveWordStats.ts";
import type { Vocab } from "../data/types.ts";
import { LessonWordPopup } from "./LessonWordPopup.tsx";
import type { WordResult } from "./lessonResults.ts";

type Row = Omit<WordResult, "misses"> & { misses: number | null };

export function missLabel(n: number): string {
  return n === 0 ? "No misses" : `${n} ${n === 1 ? "miss" : "misses"}`;
}

export function WordResults({
  words,
  vocabById,
}: {
  words: Row[];
  vocabById: Map<string, Vocab>;
}) {
  const { data: progress } = useProgress();
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = words
    .map((w) => ({ ...w, stats: wordStats(progress[w.id]) }))
    .sort(
      (a, b) =>
        (b.misses ?? 0) - (a.misses ?? 0) ||
        (b.stats?.wrong ?? 0) - (a.stats?.wrong ?? 0),
    );
  return (
    <>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
        {rows.map((w) => {
          const v = vocabById.get(w.id);
          return (
            <li key={w.id}>
              <button
                type="button"
                onClick={() => setOpenId(w.id)}
                data-tap="tint"
                className="flex w-full text-left items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-raised"
              >
                <div className="min-w-0">
                  <p>
                    <span className="zh text-xl text-text">
                      {v?.simplified}
                    </span>{" "}
                    <span className="text-sm text-text-muted">{v?.pinyin}</span>
                  </p>
                  <p className="truncate text-sm text-text-dim">
                    {v?.english[0]}
                  </p>
                  {w.stats ? (
                    <p className="mt-1 text-xs text-text-muted">
                      Flashcards: {missLabel(w.stats.wrong).toLowerCase()} in{" "}
                      {w.stats.reviewed}{" "}
                      {w.stats.reviewed === 1 ? "review" : "reviews"}
                      {w.stats.next ? ` · ${w.stats.next.toLowerCase()}` : ""}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-text-dim">
                      Not reviewed yet
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right text-xs">
                  {w.misses !== null ? (
                    <p
                      className={
                        w.misses ? "text-[var(--warn)]" : "text-[var(--accent)]"
                      }
                    >
                      {missLabel(w.misses)} this lesson
                    </p>
                  ) : null}
                  {w.aside ? (
                    <p className="mt-0.5 text-text-muted">
                      Needs more practice
                    </p>
                  ) : null}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      <LessonWordPopup
        word={openId ? vocabById.get(openId) : undefined}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}

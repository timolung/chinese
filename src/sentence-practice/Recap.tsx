// End-of-session recap: frozen timer, accuracy, words hardest first.

import { useMemo } from "react";
import type { Corpus } from "../sentences/corpusStore.ts";
import type { Grade, Result } from "./types.ts";

const SEVERITY: Record<Grade, number> = { wrong: 2, close: 1, correct: 0 };
const LABEL: Record<Grade, [string, string]> = {
  wrong: ["Missed", "border-[var(--warn)]/50 bg-[var(--warn)]/15 text-[var(--warn)]"],
  close: ["Close", "border-[var(--highlight)]/50 bg-[var(--highlight)]/15 text-[var(--highlight)]"],
  correct: ["Got it", "border-[var(--accent)]/50 bg-[var(--accent)]/15 text-[var(--accent)]"],
};

type Row = { word: string; wordId: string; misses: number; worst: Grade; final: Grade; sentenceId: string; first: number };

export function Recap({
  results,
  startedAt,
  finishedAt,
  corpus,
  onWordTap,
  onNewRound,
  onDone,
}: {
  results: Result[];
  startedAt: number;
  finishedAt: number | null;
  corpus: Corpus;
  onWordTap: (word: string, wordId: string) => void;
  onNewRound: () => void;
  onDone: () => void;
}) {
  const rows = useMemo(() => {
    const m = new Map<string, Row>();
    results.forEach((r, i) => {
      const prev = m.get(r.item.wordId);
      const miss = r.grade === "wrong" ? 1 : 0;
      if (!prev) {
        m.set(r.item.wordId, {
          word: r.item.word,
          wordId: r.item.wordId,
          misses: miss,
          worst: r.grade,
          final: r.grade,
          sentenceId: r.item.sentenceId,
          first: i,
        });
      } else {
        prev.misses += miss;
        if (SEVERITY[r.grade] > SEVERITY[prev.worst]) prev.worst = r.grade;
        prev.final = r.grade;
      }
    });
    return [...m.values()].sort(
      (a, b) =>
        b.misses - a.misses ||
        SEVERITY[b.worst] - SEVERITY[a.worst] ||
        a.first - b.first,
    );
  }, [results]);

  const seconds = Math.round(((finishedAt ?? Date.now()) - startedAt) / 1000);
  const firstTries = results.filter((r) => r.item.attempt === 1);
  const accuracy = firstTries.length
    ? Math.round(
        (firstTries.filter((r) => r.grade !== "wrong").length / firstTries.length) * 100,
      )
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Round done
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          {rows.length} words · {accuracy}% first try · {seconds}s
        </p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onNewRound}
          className="rounded-md border border-accent-border bg-accent-bg px-4 py-2 text-sm font-medium text-accent-fg"
        >
          New round
        </button>
        <button
          onClick={onDone}
          className="rounded-md border border-border bg-surface px-4 py-2 text-sm text-text hover:text-accent"
        >
          Done
        </button>
      </div>
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
        {rows.map((r) => {
          const [label, cls] = LABEL[r.worst];
          return (
            <li key={r.wordId}>
              <button
                onClick={() => onWordTap(r.word, r.wordId)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface-raised"
              >
                <div className="min-w-0">
                  <div className="zh text-xl font-medium">{r.word}</div>
                  <p className="zh truncate text-sm text-text-muted">
                    {corpus.byId.get(r.sentenceId)?.zh}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${cls}`}>
                    {label}
                  </span>
                  {r.misses > 1 ? (
                    <span className="text-[10px] text-text-dim">{r.misses} misses</span>
                  ) : null}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

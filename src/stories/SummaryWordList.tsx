// One section of the summary word list ("New words", "Familiar words",
// "Words you looked up"). Pure presentation; parent slices the full word
// array into sections before passing in.

import type { ReactNode } from "react";
import { updateProgress, useProgress } from "../data/useProgress.ts";
import { toggleStarred } from "../review/sm2.ts";
import type { SummaryWord } from "./summaryBuckets.ts";
import { FAMILIAR_THRESHOLD } from "./summaryBuckets.ts";

type TapHandler = (word: SummaryWord) => void;

type Props = {
  title: string;
  words: SummaryWord[];
  emptyLabel: string;
  onTap: TapHandler;
  noteFor?: (word: SummaryWord) => string | null; // shown in place of the seen count
  action?: ReactNode; // beside the title
};

export function SummaryWordList({ title, words, emptyLabel, onTap, noteFor, action }: Props) {
  const { data: progress } = useProgress();
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-text-muted">{title}</h2>
        {action}
      </div>
      {words.length === 0 ? (
        <p className="text-xs text-text-dim">{emptyLabel}</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {words.map((w) => (
            <WordRow
              key={w.key}
              word={w}
              starred={!!progress[w.key]?.starred}
              onTap={onTap}
              note={noteFor?.(w)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function WordRow({
  word,
  starred,
  onTap,
  note,
}: {
  word: SummaryWord;
  starred: boolean;
  onTap: TapHandler;
  note?: string | null; // undefined = show the seen count
}) {
  const shownCount = Math.min(word.seenCount, FAMILIAR_THRESHOLD);
  return (
    <li>
      <button
        type="button"
        onClick={() => onTap(word)}
        data-tap="tint"
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-raised"
      >
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="zh text-xl font-medium">{word.surface}</span>
            <span className="text-xs text-text-dim">{word.pinyin}</span>
          </div>
          {word.english.length > 0 ? (
            <p className="truncate text-sm text-text-muted">
              {word.english.join("; ")}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {/* Only HSK words can be practised, so only they can be starred. */}
          {word.vocabId ? (
            <span
              role="button"
              aria-label={starred ? "Unstar" : "Star"}
              aria-pressed={starred}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                updateProgress(word.key, (prev) => toggleStarred(prev, word.key));
              }}
              className={
                "touch-manipulation rounded-sm border px-2 py-0.5 text-xs transition-colors " +
                (starred
                  ? "border-[var(--highlight)]/70 bg-[var(--highlight)]/40 text-white"
                  : "border-border bg-surface text-text-muted hover:border-accent-border hover:text-accent")
              }
            >
              {starred ? "★" : "☆"}
            </span>
          ) : null}
          <span className="text-xs text-text-dim">
            {note === undefined ? `${shownCount} / ${FAMILIAR_THRESHOLD}` : note}
          </span>
        </div>
      </button>
    </li>
  );
}

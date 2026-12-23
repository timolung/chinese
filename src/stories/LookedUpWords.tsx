// Summary section: the words tapped while reading, with one button to star
// them all for practice. Only HSK words can be starred.

import { batchProgress, updateProgress, useProgress } from "../data/useProgress.ts";
import { toggleStarred } from "../review/sm2.ts";
import type { Lookups } from "./lookups.ts";
import type { SummaryWord } from "./summaryBuckets.ts";
import { SummaryWordList } from "./SummaryWordList.tsx";

type Props = {
  words: SummaryWord[];
  lookups: Lookups;
  onTap: (word: SummaryWord) => void;
};

export function LookedUpWords({ words, lookups, onTap }: Props) {
  const { data: progress } = useProgress();
  if (words.length === 0) return null;
  const hsk = words.filter((w) => w.vocabId);
  const toStar = hsk.filter((w) => !progress[w.key]?.starred);
  const starAll = () =>
    batchProgress(() => {
      for (const w of toStar) updateProgress(w.key, (prev) => toggleStarred(prev, w.key));
    });

  return (
    <SummaryWordList
      title={`Words you looked up (${words.length})`}
      words={words}
      emptyLabel=""
      onTap={onTap}
      noteFor={(w) => (lookups[w.surface] > 1 ? `looked up ${lookups[w.surface]}×` : null)}
      action={
        hsk.length > 0 ? (
          <button
            type="button"
            onClick={starAll}
            disabled={toStar.length === 0}
            className="touch-manipulation rounded-md border border-border bg-surface px-3 py-1.5 text-xs text-text-muted transition-colors enabled:hover:border-accent-border enabled:hover:text-accent disabled:opacity-60"
          >
            {toStar.length === 0 ? "★ All starred" : "☆ Star all"}
          </button>
        ) : null
      }
    />
  );
}

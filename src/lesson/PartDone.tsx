// The stop between two parts of a lesson: leave it for later or go on. Only the
// whole lesson counts as completed and gets an award.

import type { Vocab } from "../data/types.ts";
import { wordsThrough, type Run } from "./engine.ts";
import { resultsOf } from "./lessonResults.ts";
import { REVIEW_PART } from "./parts.ts";
import { WordResults } from "./WordResults.tsx";

const NEXT: Record<number, string> = {
  2: "Next, build sentences with them.",
  3: "Next, translate sentences with them.",
  4: "Next, a few cards of other words you know, then a quick game.",
  5: "Next, read a story with them.",
};

export function PartDone({
  run,
  next,
  vocabById,
  onStop,
  onNext,
}: {
  run: Run;
  next: number; // the part to start, from 1
  vocabById: Map<string, Vocab>;
  onStop: () => void;
  onNext: () => void;
}) {
  const behind = run.words.length - wordsThrough(run);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Part {(run.part ?? 0) + 1} complete
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          {NEXT[next]} The words stick better if you come back tomorrow, but you can
          also go on now.
          {behind > 0 && next <= REVIEW_PART
            ? ` ${behind} ${behind === 1 ? "word needs" : "words need"} another go.`
            : ""}
        </p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onStop}
          className="min-h-11 rounded-md border border-border bg-surface px-4 py-2 text-sm text-text transition-colors duration-200 hover:border-accent-border hover:text-accent"
        >
          Back to lessons
        </button>
        <button
          onClick={onNext}
          className="min-h-11 rounded-md border border-accent-border bg-accent-bg px-4 py-2 text-sm font-medium text-accent-fg transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent hover:shadow-md active:translate-y-0"
        >
          Start part {next}
        </button>
      </div>
      <WordResults words={resultsOf(run).words} vocabById={vocabById} />
    </div>
  );
}

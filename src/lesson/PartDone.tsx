// The stop between two parts of a lesson: leave it for later or go on. Only the
// whole lesson counts as completed and gets an award.

import type { Vocab } from "../data/types.ts";
import { partNumber, wordsThrough, type Run } from "./engine.ts";
import { resultsOf } from "./lessonResults.ts";
import { WordResults } from "./WordResults.tsx";

export function PartDone({
  run,
  vocabById,
  onStop,
  onNext,
}: {
  run: Run;
  vocabById: Map<string, Vocab>;
  onStop: () => void;
  onNext: () => void;
}) {
  const next = partNumber(run);
  const behind = run.words.length - wordsThrough(run);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Part {next - 1} complete
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Next, use the words in full sentences. They stick better if you come
          back tomorrow, but you can also go on now.
          {behind > 0
            ? ` ${behind} ${behind === 1 ? "word needs" : "words need"} another go first.`
            : ""}
        </p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onStop}
          className="rounded-md border border-border bg-surface px-4 py-2 text-sm text-text transition-colors duration-200 hover:border-accent-border hover:text-accent"
        >
          Back to lessons
        </button>
        <button
          onClick={onNext}
          className="rounded-md border border-accent-border bg-accent-bg px-4 py-2 text-sm font-medium text-accent-fg transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent hover:shadow-md active:translate-y-0 active:scale-[0.99]"
        >
          Start part {next}
        </button>
      </div>
      <WordResults words={resultsOf(run).words} vocabById={vocabById} />
    </div>
  );
}

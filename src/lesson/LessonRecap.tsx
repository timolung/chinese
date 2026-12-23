// End of a lesson: how each word went, most missed first.

import type { Vocab } from "../data/types.ts";
import type { Run } from "./engine.ts";
import { resultsOf } from "./lessonResults.ts";
import { useNewLesson } from "./useNewLesson.ts";
import { WordResults } from "./WordResults.tsx";

export function LessonRecap({
  run,
  vocabById,
  onHome,
}: {
  run: Run;
  vocabById: Map<string, Vocab>;
  onHome: () => void;
}) {
  const { available, start } = useNewLesson();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Lesson done
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          {run.turn} exercises and a story. Redo it or see this summary again in Lessons.
        </p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onHome}
          className="rounded-md border border-border bg-surface px-4 py-2 text-sm text-text transition-colors duration-200 hover:border-accent-border hover:text-accent"
        >
          Home
        </button>
        <button
          onClick={start}
          disabled={!available}
          className="rounded-md border border-accent-border bg-accent-bg px-4 py-2 text-sm font-medium text-accent-fg transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent hover:shadow-md active:translate-y-0 active:scale-[0.99] disabled:opacity-40"
        >
          New lesson
        </button>
      </div>
      <WordResults words={resultsOf(run).words} vocabById={vocabById} />
    </div>
  );
}

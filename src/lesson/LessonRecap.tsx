// End of a lesson: how each word went, most missed first.

import type { Vocab } from "../data/types.ts";
import { PandaCheer } from "../panda/PandaCheer.tsx";
import { Rings } from "../tap/Rings.tsx";
import { AwardBadge } from "./AwardBadge.tsx";
import type { Run } from "./engine.ts";
import { fireOf, stageOf } from "./fire.ts";
import { resultsOf } from "./lessonResults.ts";
import { useBestStreak } from "./streakRecord.ts";
import { useNewLesson } from "./useNewLesson.ts";
import { WordResults } from "./WordResults.tsx";

export function LessonRecap({
  run,
  vocabById,
  onLessons,
}: {
  run: Run;
  vocabById: Map<string, Vocab>;
  onLessons: () => void;
}) {
  const { available, start } = useNewLesson();
  const results = resultsOf(run);
  const longest = fireOf(run.fire).best;
  const best = useBestStreak();
  return (
    // Clipped at the edge of the screen, so the rings never widen the page.
    <div className="-mx-4 space-y-6 overflow-x-clip px-4">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
            {results.award === "perfect" ? "Perfect lesson" : "Lesson done"}
          </h1>
          {results.award ? (
            <Rings>
              {results.award === "perfect" ? <PandaCheer /> : <AwardBadge award={results.award} />}
            </Rings>
          ) : null}
        </div>
        <p className="mt-2 text-sm text-text-muted">
          {results.exercises} exercises. Redo it or see this summary again in Lessons.
        </p>
        {stageOf(longest) ? (
          <p className="mt-2 text-sm text-highlight">
            {longest} sentences right in a row
            {best > longest ? `. Your best is ${best}.` : ", your best so far."}
          </p>
        ) : null}
      </div>
      <div className="flex gap-2">
        <button
          onClick={onLessons}
          className="rounded-md border border-border bg-surface px-4 py-2 text-sm text-text transition-colors duration-200 hover:border-accent-border hover:text-accent"
        >
          Back to lessons
        </button>
        <button
          onClick={start}
          disabled={!available}
          className="rounded-md border border-accent-border bg-accent-bg px-4 py-2 text-sm font-medium text-accent-fg transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent hover:shadow-md active:translate-y-0 disabled:opacity-40"
        >
          New lesson
        </button>
      </div>
      <WordResults words={results.words} vocabById={vocabById} />
    </div>
  );
}

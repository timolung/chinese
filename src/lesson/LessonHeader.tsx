// Top row of a lesson: exit, the part and how many words are through it, and a
// bar for the whole lesson. Never names the words, since one of them is
// usually the answer on screen.

import { exercisesDone, partNumber, PARTS, progressOf, wordsThrough, type Run } from "./engine.ts";

export function LessonHeader({ run, onExit }: { run: Run; onExit: () => void }) {
  return (
    <div className="mb-3 space-y-2">
      <div className="flex items-center justify-between text-xs text-text-muted">
        <button
          onClick={onExit}
          className="rounded-sm px-2 py-1 transition-colors hover:bg-surface-raised hover:text-accent"
        >
          ← Exit
        </button>
        <span>
          Part {partNumber(run)} of {PARTS}
          {exercisesDone(run) ? "" : ` · ${wordsThrough(run)} of ${run.words.length} words done`}
        </span>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-surface">
        <div
          className="h-full bg-accent transition-[width] duration-200"
          style={{ width: `${progressOf(run) * 100}%` }}
        />
      </div>
    </div>
  );
}

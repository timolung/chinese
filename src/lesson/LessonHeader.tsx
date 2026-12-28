// Top row of a lesson: exit, the part and how many words are through it, and a
// bar for the whole lesson. Never names the words, since one of them is
// usually the answer on screen.

import type { Place } from "../settings/places.ts";
import { SettingsButton } from "../settings/SettingsButton.tsx";
import { exercisesDone, partNumber, PARTS, progressOf, wordsThrough, type Run } from "./engine.ts";

export function LessonHeader({
  run,
  place,
  onExit,
}: {
  run: Run;
  place?: Place; // whose settings apply to what is on screen, if any
  onExit: () => void;
}) {
  return (
    <div className="mb-3 space-y-2">
      <div className="flex items-center justify-between text-xs text-text-muted">
        <button
          onClick={onExit}
          className="min-h-11 rounded-sm px-2 transition-colors hover:bg-surface-raised hover:text-accent"
        >
          ← Exit
        </button>
        <div className="flex items-center gap-2">
          <span>
            Part {partNumber(run)} of {PARTS}
            {run.opening?.length ? ` · ${run.opening.length} cards left` : exercisesDone(run) ? "" : ` · ${wordsThrough(run)} of ${run.words.length} words done`}
          </span>
          {place ? <SettingsButton place={place} /> : null}
        </div>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-border">
        <div
          className="h-full bg-accent transition-[width] duration-200"
          style={{ width: `${progressOf(run) * 100}%` }}
        />
      </div>
    </div>
  );
}

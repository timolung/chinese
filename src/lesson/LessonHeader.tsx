// Top row of a lesson: exit, the part and how many words are through it, and a
// bar for the whole lesson. Never names the words, since one of them is
// usually the answer on screen.

import type { Place } from "../settings/places.ts";
import { SettingsButton } from "../settings/SettingsButton.tsx";
import { exercisesDone, partNumber, PARTS, progressOf, wordsThrough, type Run } from "./engine.ts";
import { isBlazing, TOP_LEVEL, type Fire } from "./fire.ts";
import { Flame } from "./Flame.tsx";

export function LessonHeader({
  run,
  fire = { level: 0, toward: 0 },
  place,
  onExit,
}: {
  run: Run;
  fire?: Fire; // live, even while the bar waits for Next
  place?: Place; // whose settings apply to what is on screen, if any
  onExit: () => void;
}) {
  const width = `${progressOf(run) * 100}%`;
  return (
    <div className="mb-3 shrink-0">
      {place && fire.level === TOP_LEVEL ? (
        <div aria-hidden="true" className="lesson-glow pointer-events-none fixed inset-x-0 bottom-0 top-[var(--header-h)] z-30 mx-auto max-w-3xl" />
      ) : null}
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
      <div className="relative mt-[30px] h-1 w-full rounded-full bg-border">
        {isBlazing(fire) ? (
          <div aria-hidden="true" className="lesson-blaze pointer-events-none absolute -inset-y-1 left-0 rounded-full" style={{ width }} />
        ) : null}
        <div
          className="relative h-full rounded-full bg-accent motion-safe:transition-[width] duration-200"
          style={{ width }}
        >
          <Flame fire={fire} />
        </div>
      </div>
    </div>
  );
}

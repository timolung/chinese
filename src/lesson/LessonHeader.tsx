// Top row of a lesson: exit, the part, and a bar for how far the part is. Never
// names the words, since one of them is usually the answer on screen. Stays at the
// top while a long exercise scrolls down to its answer, or nobody would see what
// the answer does to the fire.

import { ExitPanda } from "../panda/ExitPanda.tsx";
import type { Place } from "../settings/places.ts";
import { SettingsButton } from "../settings/SettingsButton.tsx";
import { PARTS, progressOf, type Run } from "./engine.ts";
import { FireBar } from "./flames/FireBar.tsx";

export function LessonHeader({
  lessonId,
  run,
  live,
  place,
  onExit,
}: {
  lessonId: string;
  run: Run;
  live: Run; // with the answer on screen, while the text above the bar waits for Next
  place?: Place; // whose settings apply to what is on screen, if any
  onExit: () => void;
}) {
  const part = run.part ?? 0;
  const cards = run.opening?.length || run.partFour?.left.length;
  return (
    <div className="sticky top-[var(--header-h)] z-20 -mx-4 mb-0.5 shrink-0 bg-bg px-4 pb-2.5">
      <div className="flex items-center justify-between text-xs text-text-muted">
        <ExitPanda>
          <button
            onClick={onExit}
            className="min-h-11 rounded-sm px-2 transition-colors hover:bg-surface-raised hover:text-accent"
          >
            ← Exit
          </button>
        </ExitPanda>
        <div className="flex items-center gap-2">
          <span>
            Part {part + 1} of {PARTS}
            {cards ? ` · ${cards} ${cards === 1 ? "card" : "cards"} left` : ""}
          </span>
          {place ? <SettingsButton place={place} /> : null}
        </div>
      </div>
      <div className="mt-4">
        <FireBar lessonId={`${lessonId}:${part}`} fire={live.fire} progress={progressOf(live)} />
      </div>
    </div>
  );
}

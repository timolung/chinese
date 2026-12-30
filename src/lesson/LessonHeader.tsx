// Top row of a lesson: exit, the part and how many words are through it, and a
// bar for the whole lesson. Never names the words, since one of them is usually the
// answer on screen. Stays at the top while a long exercise scrolls down to its
// answer, or nobody would see what the answer does to the fire.

import type { Place } from "../settings/places.ts";
import { SettingsButton } from "../settings/SettingsButton.tsx";
import { PARTS, progressOf, wordsThrough, type Run } from "./engine.ts";
import { fireOf, stageOf, type SavedFire } from "./fire.ts";
import { FireBar } from "./flames/FireBar.tsx";
import { REVIEW_PART } from "./parts.ts";

const EDGE = ["", "", "border-[var(--fire-3)]", "border-[var(--beam-3)]", "border-[var(--star-3)]"]; // by stage

export function LessonHeader({
  lessonId,
  run,
  fire,
  place,
  onExit,
}: {
  lessonId: string;
  run: Run;
  fire?: SavedFire; // live, even while the bar waits for Next
  place?: Place; // whose settings apply to what is on screen, if any
  onExit: () => void;
}) {
  const stage = stageOf(fireOf(fire).row);
  const part = run.part ?? 0;
  const cards = run.opening?.length || run.partFour?.left.length;
  return (
    <div className="sticky top-[var(--header-h)] z-20 -mx-4 mb-0.5 shrink-0 bg-bg px-4 pb-2.5">
      {stage >= 2 ? (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-x-0 bottom-0 top-[var(--header-h)] z-30 mx-auto max-w-3xl border-2 ${EDGE[stage]}`}
        />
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
            Part {part + 1} of {PARTS}
            {cards ? ` · ${cards} ${cards === 1 ? "card" : "cards"} left` : part >= REVIEW_PART ? "" : ` · ${wordsThrough(run)} of ${run.words.length} words done`}
          </span>
          {place ? <SettingsButton place={place} /> : null}
        </div>
      </div>
      <div className="mt-[34px]">
        <FireBar lessonId={lessonId} fire={fire} progress={progressOf(run)} />
      </div>
    </div>
  );
}

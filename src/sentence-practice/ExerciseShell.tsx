// Frame around one exercise: progress, exit, Next. The exercise shows its own answer.

import { useEffect, type ReactNode } from "react";
import { ExitPanda } from "../panda/ExitPanda.tsx";
import type { Result } from "./types.ts";
import { stopSentence } from "../sentences/playSentence.ts";
import { SettingsButton } from "../settings/SettingsButton.tsx";

const TITLE = {
  fill: "Fill in the blank",
  order: "Put the words in order",
  listen: "Build what you hear",
  translate: "Translate into Chinese",
  read: "Translate into English",
  reply: "Build the reply",
};

export function ExerciseShell({
  position,
  total,
  type,
  retry,
  result,
  onNext,
  onExit,
  header,
  children,
}: {
  position: number;
  total: number;
  type: keyof typeof TITLE;
  retry: boolean;
  result: Result | null;
  onNext: () => void;
  onExit: () => void;
  // Replaces the exit / counter / progress bar row.
  header?: ReactNode;
  children: ReactNode;
}) {
  // Each new exercise starts at the top (route doesn't change between items).
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [position]);

  return (
    <div className="flex min-h-[70vh] flex-col space-y-5 pb-40">
      {header ?? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-text-muted">
            <ExitPanda>
              <button
                onClick={() => {
                  stopSentence();
                  onExit();
                }}
                className="-my-2 min-h-11 rounded-sm px-2 hover:bg-surface-raised hover:text-accent"
              >
                ← Exit
              </button>
            </ExitPanda>
            <div className="flex items-center gap-2">
              <span>
                {position} / {total}
                {retry ? " · retry" : ""}
              </span>
              <SettingsButton place="sentences" />
            </div>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-border">
            <div
              className="h-full bg-accent transition-[width] duration-200"
              style={{ width: `${(position / total) * 100}%` }}
            />
          </div>
        </div>
      )}

      <h1 className="text-sm font-medium uppercase tracking-wide text-text-dim">
        {TITLE[type]}
      </h1>
      {children}

      {result ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 backdrop-blur">
          <div className="pb-thumb mx-auto max-w-3xl px-4 pt-4">
            <button
              onClick={() => {
                stopSentence(); // cut off any audio still playing
                onNext();
              }}
              className="w-full rounded-md border border-accent-border bg-accent-bg py-3 text-sm font-medium text-accent-fg"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

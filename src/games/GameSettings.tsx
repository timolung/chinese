// The settings every game shares, folded away on the Games page.

import { AnswerInBar } from "./answerIn.tsx";
import { SoundBar } from "./sound.tsx";

export function GameSettings() {
  return (
    <details className="rounded-md border border-border bg-surface">
      <summary className="cursor-pointer select-none px-3 py-2 text-xs text-text-muted transition-colors hover:text-accent">
        Settings
      </summary>
      <div className="space-y-4 border-t border-border p-3">
        <AnswerInBar />
        <SoundBar />
      </div>
    </details>
  );
}

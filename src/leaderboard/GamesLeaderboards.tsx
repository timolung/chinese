// The Leaderboards section on the Games tab. Open at first; can be folded.

import { Board } from "./Board.tsx";

export function GamesLeaderboards() {
  return (
    <details open className="rounded-md border border-border bg-surface">
      <summary className="cursor-pointer select-none px-3 py-2 text-xs text-text-muted transition-colors hover:text-accent">
        Leaderboards
      </summary>
      <div className="border-t border-border p-3">
        <Board measures={["timed", "lookalikes"]} saveAs="games" />
      </div>
    </details>
  );
}

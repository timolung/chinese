// Playback controls, pinned under the site header while a story is read.

import type { ReactNode } from "react";
import { SPEEDS, type StoryPlayer } from "./useStoryPlayer.ts";

export function PlayerBar({
  player,
  onMove,
}: {
  player: StoryPlayer;
  onMove: () => void; // play or skip was pressed
}) {
  const { state, total, speed } = player;
  if (!state.open) return null;
  const speedAt = SPEEDS.findIndex((s) => s.value === speed);
  const move = (fn: () => void) => () => {
    onMove();
    fn();
  };
  return (
    <div className="sticky top-[calc(var(--header-h)+0.5rem)] z-20 flex items-center rounded-lg border border-border bg-surface/95 p-1 shadow-md backdrop-blur">
      <IconButton label="Previous sentence" onClick={move(() => player.skip(-1))}>
        <path d="M18 6v12l-9-6zM6 6h2v12H6z" />
      </IconButton>
      {state.playing ? (
        <IconButton label="Pause" onClick={player.pause}>
          <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
        </IconButton>
      ) : (
        <IconButton label="Play" onClick={move(player.play)}>
          <path d="M7 5v14l12-7z" />
        </IconButton>
      )}
      <IconButton label="Next sentence" onClick={move(() => player.skip(1))}>
        <path d="M6 6v12l9-6zM16 6h2v12h-2z" />
      </IconButton>
      <span className="flex-1 text-center text-xs tabular-nums text-text-dim">
        {state.index + 1} / {total}
      </span>
      <div role="group" aria-label="Speed" className="flex items-center">
        <IconButton
          label="Slower"
          narrow
          disabled={speedAt === 0}
          onClick={() => player.setSpeed(SPEEDS[speedAt - 1].value)}
        >
          <path d="M6 11h12v2H6z" />
        </IconButton>
        <span aria-live="polite" className="w-8 text-center text-xs tabular-nums text-text-muted">
          {SPEEDS[speedAt].label}
        </span>
        <IconButton
          label="Faster"
          narrow
          disabled={speedAt === SPEEDS.length - 1}
          onClick={() => player.setSpeed(SPEEDS[speedAt + 1].value)}
        >
          <path d="M11 6h2v5h5v2h-5v5h-2v-5H6v-2h5z" />
        </IconButton>
      </div>
      <IconButton label="Stop reading" onClick={player.close}>
        <path d="M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z" />
      </IconButton>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled = false,
  narrow = false,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  narrow?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`${narrow ? "w-9" : "w-11"} flex h-11 touch-manipulation items-center justify-center rounded-md text-text transition-colors hover:text-accent active:scale-95 disabled:opacity-30`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
        {children}
      </svg>
    </button>
  );
}

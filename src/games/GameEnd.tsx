// When a game ends: a sound, and a small message that slides down over the empty
// part of the header, or on a phone over the way out, so it covers nothing of the question or the results.
//
// Keep it mounted from the game into the results, or the message starts over.

import { useEffect, useState } from "react";
import { playNote, withAudio } from "../feedback/audio.ts";
import { getSoundOn } from "../settings/useSoundPref.ts";
import { END_NOTES, type End } from "./endNotes.ts";

const AFTER_WORD = 1400; // ms, so the last word comes first if it is said

export function GameEnd({
  end,
  lastRight,
}: {
  end: End | null; // null = still going
  lastRight: boolean | null; // the answer that ended it; null = time ran out
}) {
  const [shown, setShown] = useState<End | null>(null);

  useEffect(() => {
    setShown(null);
    if (!end) return;
    const said = lastRight !== null && getSoundOn(lastRight ? "gamesRight" : "gamesWrong");
    const t = setTimeout(
      () => {
        setShown(end);
        endSound(end);
      },
      said ? AFTER_WORD : 0,
    );
    return () => clearTimeout(t);
    // Once, when it ends.
  }, [end]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 mx-auto flex h-15 max-w-3xl items-center justify-center md:justify-start md:pl-28"
    >
      {shown ? (
        <span
          onAnimationEnd={() => setShown(null)}
          className={
            "game-end rounded-full border px-3.5 py-1.5 text-sm font-medium " +
            (shown === "completed"
              ? "border-accent bg-accent-bg text-accent-fg"
              : "border-[var(--warn)] bg-surface text-[var(--warn)]")
          }
        >
          {shown === "completed" ? "Completed" : "Game over"}
        </span>
      ) : null}
    </div>
  );
}

function endSound(end: End): void {
  if (document.hidden || !getSoundOn("effects")) return;
  withAudio((c) => {
    for (const note of END_NOTES[end]) playNote(c, note);
  });
}

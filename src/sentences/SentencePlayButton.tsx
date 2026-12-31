// Play a sentence's recording with the same pressed/playing animation as
// the word pronunciation button.

import { useEffect, useState } from "react";
import { SpeakerIcon } from "../speech/SpeakButton.tsx";
import { playSentence } from "./playSentence.ts";
import { useVolumeHint } from "./useVolumeHint.ts";
import type { Sentence } from "./types.ts";

const SLOW = 0.65; // of the recorded speed

export function SentencePlayButton({
  sentence,
  srcRef,
  label,
  className = "",
  autoPlay = false,
  slow = false,
}: {
  sentence: Sentence;
  srcRef: string;
  // Text after the icon (e.g. "Play"); icon-only when omitted.
  label?: string;
  className?: string;
  // Play once on mount (with the playing animation).
  autoPlay?: boolean;
  // Plays it slowly, and says so instead of the icon.
  slow?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const volumeHint = useVolumeHint();
  const play = () =>
    playSentence(sentence, srcRef, {
      onStart: () => setPlaying(true),
      onEnd: () => setPlaying(false),
      rate: slow ? SLOW : undefined,
    });
  useEffect(() => {
    if (autoPlay) play();
    // mount-only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <button
      type="button"
      aria-label={slow ? "Play slowly" : "Play sentence"}
      aria-pressed={playing}
      onClick={(e) => {
        e.stopPropagation();
        volumeHint();
        play();
      }}
      className={
        "inline-flex touch-manipulation items-center justify-center gap-1.5 border transition-all duration-150 " +
        (playing
          ? "border-accent bg-accent text-bg shadow-[0_0_0_4px_var(--accent-bg)] "
          : "border-border bg-surface text-text-muted hover:border-accent-border hover:text-accent ") +
        className
      }
    >
      {slow ? <span>Slow</span> : <SpeakerIcon />}
      {label ? <span>{label}</span> : null}
    </button>
  );
}

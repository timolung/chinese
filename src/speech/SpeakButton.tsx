import { useRef, useState } from "react";
import { isSpeechAvailable, speak } from "./speak.ts";

type Props = {
  text: string;
  size?: "sm" | "md" | "lg";
  label?: string;
};

const sizeClass: Record<NonNullable<Props["size"]>, string> = {
  sm: "h-7 w-7 text-sm",
  md: "h-9 w-9 text-base",
  lg: "h-11 w-11 text-lg",
};

// Three consecutive taps on the same button within this window read
// as "I didn't hear it" — iOS exposes no API for the silent switch,
// so we infer from retry behaviour.
const REPEAT_HINT_MS = 3000;
const TAPS_TO_HINT = 3;

export function SpeakButton({ text, size = "md", label }: Props) {
  const [playing, setPlaying] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const lastTapAt = useRef(0);
  const streak = useRef(0);
  const hintAlreadyShown = useRef(false);
  if (!isSpeechAvailable()) return null;

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    const now = Date.now();
    const quickRepeat = now - lastTapAt.current < REPEAT_HINT_MS;
    lastTapAt.current = now;
    streak.current = quickRepeat ? streak.current + 1 : 1;
    if (showHint) {
      setShowHint(false);
    } else if (streak.current >= TAPS_TO_HINT && !hintAlreadyShown.current) {
      setShowHint(true);
      hintAlreadyShown.current = true;
    }
    speak(text, {
      onStart: () => setPlaying(true),
      onEnd: () => setPlaying(false),
    });
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleClick}
        aria-label={label ?? `Play pronunciation of ${text}`}
        aria-pressed={playing}
        className={
          "inline-flex touch-manipulation items-center justify-center rounded-full border transition-all duration-150 active:scale-90 " +
          sizeClass[size] +
          " " +
          (playing
            ? "border-accent bg-accent text-accent-fg shadow-[0_0_0_4px_var(--accent-bg)]"
            : "border-border bg-surface text-text-muted hover:border-accent-border hover:text-accent")
        }
      >
        <SpeakerIcon />
      </button>
      {showHint ? (
        <span className="text-xs text-warn">
          No sound? Flip silent switch.
        </span>
      ) : null}
    </span>
  );
}

function SpeakerIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}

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

// Two taps on the same button within this window are read as "I didn't
// hear the first one" — iOS has no API to tell us the ringer is muted,
// so we infer from the user's retry behaviour.
const REPEAT_HINT_MS = 3000;

export function SpeakButton({ text, size = "md", label }: Props) {
  const [showHint, setShowHint] = useState(false);
  const lastTapAt = useRef(0);
  if (!isSpeechAvailable()) return null;

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    const now = Date.now();
    const quickRepeat = now - lastTapAt.current < REPEAT_HINT_MS;
    lastTapAt.current = now;
    setShowHint(quickRepeat);
    speak(text);
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleClick}
        aria-label={label ?? `Play pronunciation of ${text}`}
        className={
          "inline-flex touch-manipulation items-center justify-center rounded-full border border-border bg-surface text-text-muted transition-colors duration-200 hover:border-accent-border hover:text-accent active:scale-95 " +
          sizeClass[size]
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

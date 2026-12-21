// Same rule as the word SpeakButton: three taps on one button within 3s
// reads as "I can't hear it" (iOS exposes no silent-switch API), so show
// the volume toast once per button.

import { useRef } from "react";
import { emitSpeechToast } from "../speech/toast.ts";

const REPEAT_HINT_MS = 3000;
const TAPS_TO_HINT = 3;

export function useVolumeHint(): () => void {
  const lastTapAt = useRef(0);
  const streak = useRef(0);
  const shown = useRef(false);
  return () => {
    const now = Date.now();
    const quick = now - lastTapAt.current < REPEAT_HINT_MS;
    lastTapAt.current = now;
    streak.current = quick ? streak.current + 1 : 1;
    if (streak.current >= TAPS_TO_HINT && !shown.current) {
      shown.current = true;
      emitSpeechToast("Can't hear it? Turn up the volume.");
    }
  };
}

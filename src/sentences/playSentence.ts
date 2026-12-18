// Play upstream recording via jsDelivr (pinned to the corpus build ref);
// fall back to browser speech synthesis if it can't load.

import { speak, type SpeakOpts } from "../speech/speak.ts";
import type { Sentence } from "./types.ts";

let current: HTMLAudioElement | null = null;

// Stop whatever sentence audio is playing (recording or speech fallback).
export function stopSentence(): void {
  const a = current;
  current = null; // so a pending error can't trigger the speech fallback
  a?.pause();
  if (typeof window !== "undefined" && "speechSynthesis" in window)
    window.speechSynthesis.cancel();
}

export function audioUrl(srcRef: string, id: string): string {
  return `https://cdn.jsdelivr.net/gh/no7z/hsk-sentences-audio@${srcRef}/dist/audio/${id}.mp3`;
}

// opts.onStart/onEnd fire for either the recording or the speech
// fallback; onEnd also fires when another sentence interrupts this one.
export function playSentence(
  s: Sentence,
  srcRef: string,
  opts?: SpeakOpts,
): void {
  current?.pause();
  const a = new Audio(audioUrl(srcRef, s.id));
  current = a;
  let fellBack = false;
  const fallback = () => {
    if (fellBack || current !== a) return;
    fellBack = true;
    speak(s.zh, opts);
  };
  a.addEventListener("playing", () => opts?.onStart?.());
  a.addEventListener("ended", () => opts?.onEnd?.());
  a.addEventListener("pause", () => opts?.onEnd?.());
  a.addEventListener("error", () => {
    opts?.onEnd?.();
    fallback();
  });
  a.play().catch(() => {
    opts?.onEnd?.();
    fallback();
  });
}

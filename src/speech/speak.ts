// Mandarin TTS via window.speechSynthesis. Universally available and
// uses the OS voice (Siri on iOS, Google TTS on Android). The iOS
// silent switch is bypassed via silentSwitchUnlock.ts.

import { unlockSilentSwitch } from "./silentSwitchUnlock.ts";

export type SpeakOpts = {
  onStart?: () => void;
  onEnd?: () => void;
  rate?: number;
  // Reached a word, at this position in the text. Not every voice reports it.
  onWord?: (index: number, length?: number) => void;
  // Follows straight on from speech that just ended, so there is nothing to
  // interrupt.
  queued?: boolean;
};

// Chrome can drop an utterance, and its end event, that nothing refers to.
let current: SpeechSynthesisUtterance | null = null;

let cachedVoice: SpeechSynthesisVoice | null | undefined = undefined;

function pickVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice !== undefined) return cachedVoice;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;
  const zhCN = voices.filter((v) => v.lang === "zh-CN" || v.lang === "zh_CN");
  const zhAny = voices.filter((v) => v.lang.toLowerCase().startsWith("zh"));
  const pool = zhCN.length > 0 ? zhCN : zhAny;
  cachedVoice = pool[0] ?? null;
  return cachedVoice;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.addEventListener?.("voiceschanged", () => {
    cachedVoice = undefined;
  });
}

export function speak(text: string, opts?: SpeakOpts): void {
  if (typeof window === "undefined") return;
  if (!("speechSynthesis" in window)) return;
  if (!opts?.queued) {
    unlockSilentSwitch();
    // Newest sound wins: let other players (sentence recordings) stop.
    window.dispatchEvent(new Event("app:speak-start"));
    window.speechSynthesis.cancel();
  }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "zh-CN";
  u.rate = opts?.rate ?? 0.85;
  const voice = pickVoice();
  if (voice) u.voice = voice;
  if (opts?.onStart) u.onstart = () => opts.onStart?.();
  if (opts?.onEnd) {
    u.onend = () => opts.onEnd?.();
    u.onerror = () => opts.onEnd?.();
  }
  if (opts?.onWord)
    u.onboundary = (e) => {
      if (e.name !== "sentence") opts.onWord?.(e.charIndex, e.charLength);
    };
  current = u;
  window.speechSynthesis.speak(current);
}

export function stopSpeaking(): void {
  if (isSpeechAvailable()) window.speechSynthesis.cancel();
}

export function isSpeechAvailable(): boolean {
  if (typeof window === "undefined") return false;
  return "speechSynthesis" in window;
}

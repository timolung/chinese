// Mandarin TTS via window.speechSynthesis. Universally available and
// uses the OS voice (Siri on iOS, Google TTS on Android). The iOS
// silent switch is bypassed via silentSwitchUnlock.ts.

import { unlockSilentSwitch } from "./silentSwitchUnlock.ts";

export type SpeakOpts = {
  onStart?: () => void;
  onEnd?: () => void;
};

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
  unlockSilentSwitch();
  // Newest sound wins: let other players (sentence recordings) stop.
  window.dispatchEvent(new Event("app:speak-start"));
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "zh-CN";
  u.rate = 0.85;
  const voice = pickVoice();
  if (voice) u.voice = voice;
  if (opts?.onStart) u.onstart = () => opts.onStart?.();
  if (opts?.onEnd) {
    u.onend = () => opts.onEnd?.();
    u.onerror = () => opts.onEnd?.();
  }
  window.speechSynthesis.speak(u);
}

export function isSpeechAvailable(): boolean {
  if (typeof window === "undefined") return false;
  return "speechSynthesis" in window;
}

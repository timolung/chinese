// Speak a word only when that context's sound setting is on. Call after
// the UI action (placing a tile, opening a card) — speech is async and
// never blocks the tap.

import { getSoundOn, type SoundKind } from "../settings/useSoundPref.ts";
import { speak } from "./speak.ts";

export function autoSpeak(kind: SoundKind, text: string): void {
  if (getSoundOn(kind)) speak(text);
}

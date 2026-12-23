// Say the word after answering in a game: separate switches for right and
// wrong answers, both off to begin with.

import { getSoundOn, setSoundOn, useSoundPrefs } from "../settings/useSoundPref.ts";
import { speak } from "../speech/speak.ts";
import { Chip } from "../ui/Chip.tsx";

export function speakAnswer(word: string, right: boolean): void {
  if (getSoundOn(right ? "gamesRight" : "gamesWrong")) speak(word);
}

export function SoundBar() {
  const { gamesRight, gamesWrong } = useSoundPrefs();
  return (
    <section aria-label="Sound" className="space-y-2">
      <p className="text-xs text-text-dim">Say the word after</p>
      <div className="flex flex-wrap gap-2">
        <Chip
          label="Right answers"
          active={gamesRight}
          onClick={() => setSoundOn("gamesRight", !gamesRight)}
        />
        <Chip
          label="Wrong answers"
          active={gamesWrong}
          onClick={() => setSoundOn("gamesWrong", !gamesWrong)}
        />
      </div>
    </section>
  );
}

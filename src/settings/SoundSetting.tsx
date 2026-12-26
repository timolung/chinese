// Settings sections: the sounds of the app, and what is said aloud by itself.

import { tapSound } from "../tap/press.ts";
import { Chip } from "../ui/Chip.tsx";
import { SettingRow } from "./SettingRow.tsx";
import { setSoundOn, useSoundPrefs, type SoundKind } from "./useSoundPref.ts";

const ALOUD: Array<[SoundKind, string]> = [
  ["flashcards", "Flashcards"],
  ["sentenceWords", "Sentence words"],
  ["practiceAnswers", "Practice answers"],
  ["stories", "Stories"],
  ["library", "Dictionary"],
];

export function SoundSetting() {
  const prefs = useSoundPrefs();
  return (
    <>
      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <SettingRow
          title="Sound effects"
          desc="For right and wrong answers, and when a game ends."
          on={prefs.effects}
          onChange={(on) => setSoundOn("effects", on)}
        />
        <SettingRow
          title="Tap sounds"
          desc="A drop when you open something, a tick for tabs and switches."
          on={prefs.taps}
          onChange={(on) => {
            setSoundOn("taps", on);
            if (on) tapSound("on"); // to hear what it does
          }}
        />
      </section>
      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <div className="space-y-0.5">
          <h3 className="text-sm text-text">Say it aloud</h3>
          <p className="text-xs text-text-muted">Without tapping a speaker button.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {ALOUD.map(([kind, label]) => (
            <Chip
              key={kind}
              label={label}
              active={prefs[kind]}
              onClick={() => setSoundOn(kind, !prefs[kind])}
            />
          ))}
        </div>
      </section>
    </>
  );
}

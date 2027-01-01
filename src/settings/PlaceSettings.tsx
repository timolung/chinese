// The settings of one screen, and a way to all of them.

import { PLACES, type Place, type SettingKey } from "./places.ts";
import { SettingRow } from "./SettingRow.tsx";
import { openSettings } from "./settingsOpen.ts";
import { setEnglishFront, setShowFrontHints, setWordHints, useReviewPrefs } from "./useReviewPrefs.ts";
import { setSoundOn, useSoundPrefs } from "./useSoundPref.ts";

export function PlaceSettings({ place }: { place: Place }) {
  const sounds = useSoundPrefs();
  const { showFrontHints, wordHints, englishFront } = useReviewPrefs();
  const isOn = (key: SettingKey) =>
    key === "frontHints" ? showFrontHints : key === "wordHints" ? wordHints : key === "englishFront" ? englishFront : sounds[key];
  const change = (key: SettingKey, on: boolean) => {
    if (key === "frontHints") setShowFrontHints(on);
    else if (key === "wordHints") setWordHints(on);
    else if (key === "englishFront") setEnglishFront(on);
    else setSoundOn(key, on);
  };
  return (
    <>
      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        {PLACES[place].settings.map(([key, label]) => (
          <SettingRow key={key} title={label} on={isOn(key)} onChange={(on) => change(key, on)} />
        ))}
      </section>
      <div className="text-center">
        <button
          type="button"
          onClick={openSettings}
          className="px-3 py-1 text-xs text-text-muted underline decoration-dotted underline-offset-4 hover:text-accent"
        >
          All settings
        </button>
      </div>
    </>
  );
}

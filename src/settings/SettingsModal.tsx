// Settings popup over the current page, so opening it never unmounts
// an in-progress review or practice session. From inside a session it shows
// only the settings for that screen.

import { useEffect } from "react";
import { PLACES } from "./places.ts";
import { PlaceSettings } from "./PlaceSettings.tsx";
import { closeSettings, useSettingsOpen, useSettingsPlace } from "./settingsOpen.ts";
import { SoundSetting } from "./SoundSetting.tsx";
import { EnglishFrontSetting } from "./EnglishFrontSetting.tsx";
import { FrontHintsSetting } from "./FrontHintsSetting.tsx";
import { ThemeSetting } from "./ThemeSetting.tsx";
import { WordHintsSetting } from "./WordHintsSetting.tsx";

export function SettingsModal() {
  const open = useSettingsOpen();
  const place = useSettingsPlace();
  const title = place ? PLACES[place].title : "Settings";

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeSettings();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  return (
    <div
      className="dim fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 sm:items-center"
      onClick={closeSettings}
    >
      <div
        role="dialog"
        aria-label={title}
        className="rise w-full max-w-md space-y-4 rounded-lg border border-border bg-bg p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-medium text-text">{title}</h2>
          <button
            type="button"
            onClick={closeSettings}
            aria-label="Close settings"
            className="text-sm text-text-muted hover:text-accent"
          >
            Close
          </button>
        </div>
        {place ? (
          <PlaceSettings place={place} />
        ) : (
          <>
            <ThemeSetting />
            <SoundSetting />
            <EnglishFrontSetting />
            <FrontHintsSetting />
            <WordHintsSetting />
          </>
        )}
      </div>
    </div>
  );
}

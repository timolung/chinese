// Opens the settings of the screen it is on. Goes last in that screen's top
// row; the tap area reaches outside the row, so the row gets no taller.

import { useEffect } from "react";
import { PLACES, type Place } from "./places.ts";
import { closePlaceSettings, openSettingsFor } from "./settingsOpen.ts";

export function SettingsButton({ place }: { place: Place }) {
  // Going back with the popup open would leave it over another page.
  useEffect(() => closePlaceSettings, []);
  return (
    <button
      type="button"
      onClick={() => openSettingsFor(place)}
      aria-label={PLACES[place].title}
      className="-my-2.5 -mr-[11px] inline-flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center text-text-muted transition-colors hover:text-accent"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M4 8h9M19 8h1M4 16h1M11 16h9" />
        <circle cx="16" cy="8" r="2.6" />
        <circle cx="8" cy="16" r="2.6" />
      </svg>
    </button>
  );
}

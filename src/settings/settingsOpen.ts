// Open/closed state for the Settings popup, so the nav (desktop and
// mobile) and the sessions can open it without prop threading.

import { useEffect, useState } from "react";
import type { Place } from "./places.ts";

let open = false;
let place: Place | null = null; // null: all settings
const subs = new Set<() => void>();

function set(next: boolean, at: Place | null = null) {
  open = next;
  place = at;
  for (const s of subs) s();
}

export const openSettings = () => set(true);
export const openSettingsFor = (at: Place) => set(true, at);
export const closeSettings = () => set(false);
export const closePlaceSettings = () => {
  if (place) closeSettings();
};

export function useSettingsOpen(): boolean {
  const [, bump] = useState(0);
  useEffect(() => {
    const n = () => bump((x) => x + 1);
    subs.add(n);
    return () => void subs.delete(n);
  }, []);
  return open;
}

export function useSettingsPlace(): Place | null {
  useSettingsOpen();
  return place;
}

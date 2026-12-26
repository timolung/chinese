// How the app looks: dark, light, or as the device is set. Per browser, not
// synced. The colors are in colors.css, under data-theme on <html>, which a
// script in index.html sets before the first paint.

import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light" | "auto";

export const KEY = "theme.v1";

const subs = new Set<() => void>();

export function getTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "light" || saved === "auto" ? saved : "dark";
  } catch {
    return "dark";
  }
}

export const lookOf = (theme: Theme, deviceIsLight: boolean): "dark" | "light" =>
  theme === "light" || (theme === "auto" && deviceIsLight) ? "light" : "dark";

export function setTheme(theme: Theme): void {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* ignore */
  }
  apply();
}

export const useTheme = (): Theme => useSyncExternalStore(subscribe, getTheme);

function subscribe(fn: () => void): () => void {
  subs.add(fn);
  return () => subs.delete(fn);
}

const deviceLight = () => matchMedia("(prefers-color-scheme: light)");

function apply(): void {
  const root = document.documentElement;
  root.classList.add("changing-look");
  root.dataset.theme = lookOf(getTheme(), deviceLight().matches);
  // Reading a color also settles the new ones, so transitions can go back on.
  const bg = getComputedStyle(root).getPropertyValue("--bg");
  document.querySelector<HTMLMetaElement>("meta[name=theme-color]")!.content = bg;
  requestAnimationFrame(() => root.classList.remove("changing-look"));
  for (const fn of subs) fn();
}

// Call once at the start.
export function startTheme(): void {
  apply();
  deviceLight().addEventListener("change", apply);
  // Another tab changed it.
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) apply();
  });
}

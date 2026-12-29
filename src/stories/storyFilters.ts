// The Stories page filters, remembered on this device, and a way for other
// pages to link to it already showing read stories. Such a link holds only
// until the app is closed (sessionStorage), and never replaces what was picked
// on the page itself. Not in the URL, so that going back to Stories keeps
// whatever was picked since.

import { useState } from "react";

export const HSK_KEY = "stories.filter.hsk.v1";
// Several levels, as "1,3"; empty is every level. Replaces HSK_KEY on the page.
export const LEVELS_KEY = "stories.filter.levels.v1";
export const SECTION_KEY = "stories.filter.section.v1";
export const READ_KEY = "stories.filter.read.v1";
export const SORT_KEY = "stories.filter.sort.v1";

export function useStoryFilter<T extends string>(
  key: string,
  initial: T,
  options: readonly string[],
): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = sessionStorage.getItem(key) ?? localStorage.getItem(key);
      return saved !== null && options.includes(saved) ? (saved as T) : initial;
    } catch {
      return initial;
    }
  });
  const choose = (next: T) => {
    setValue(next);
    try {
      sessionStorage.removeItem(key);
      localStorage.setItem(key, next);
    } catch {
      /* not saved */
    }
  };
  return [value, choose];
}

// Picked HSK levels, oldest key read once so a level picked before stays.
export function useStoryLevels(): [number[], (next: number[]) => void] {
  const parse = (s: string | null) =>
    s && /^[1-7](,[1-7])*$/.test(s) ? s.split(",").map(Number) : null;
  const [levels, setLevels] = useState<number[]>(() => {
    try {
      const preset = sessionStorage.getItem(LEVELS_KEY);
      if (preset !== null) return parse(preset) ?? [];
      const saved = localStorage.getItem(LEVELS_KEY);
      return parse(saved ?? localStorage.getItem(HSK_KEY)) ?? [];
    } catch {
      return [];
    }
  });
  const choose = (next: number[]) => {
    setLevels(next);
    try {
      sessionStorage.removeItem(LEVELS_KEY);
      localStorage.setItem(LEVELS_KEY, next.join(","));
    } catch {
      /* not saved */
    }
  };
  return [levels, choose];
}

// Call before navigating to /stories: every read story by level, no
// other filter.
export function presetReadStories(): void {
  try {
    sessionStorage.setItem(LEVELS_KEY, "");
    sessionStorage.setItem(SECTION_KEY, "all");
    sessionStorage.setItem(READ_KEY, "read");
    sessionStorage.setItem(SORT_KEY, "level");
  } catch {
    /* ignore */
  }
}

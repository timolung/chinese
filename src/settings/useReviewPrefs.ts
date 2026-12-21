// Per-browser review preferences. Singleton + localStorage, matching
// the pattern used by useProfile for the sync backend override.

import { useEffect, useState } from "react";

const KEY = "reviewPrefs.v1";

export type ReviewPrefs = {
  // When true, the pre-flip card shows a sound button and a
  // "Show pinyin" toggle. When false, the card is bare (just the
  // character) — the original behaviour.
  showFrontHints: boolean;
};

const defaults: ReviewPrefs = {
  showFrontHints: true,
};

let state: ReviewPrefs | null = null;
const subs = new Set<() => void>();

function load(): ReviewPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...defaults };
    const parsed = JSON.parse(raw) as Partial<ReviewPrefs>;
    return {
      showFrontHints:
        typeof parsed.showFrontHints === "boolean"
          ? parsed.showFrontHints
          : defaults.showFrontHints,
    };
  } catch {
    return { ...defaults };
  }
}

function save(p: ReviewPrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

function ensure(): ReviewPrefs {
  if (state === null) state = load();
  return state;
}

function notify() {
  for (const s of subs) s();
}

export function setShowFrontHints(value: boolean): void {
  const next: ReviewPrefs = { ...ensure(), showFrontHints: value };
  state = next;
  save(next);
  notify();
}

export function useReviewPrefs(): ReviewPrefs {
  const [, bump] = useState(0);
  useEffect(() => {
    const n = () => bump((x) => x + 1);
    subs.add(n);
    return () => void subs.delete(n);
  }, []);
  return ensure();
}

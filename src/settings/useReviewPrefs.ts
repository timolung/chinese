// Per-browser review preferences. Singleton + localStorage, matching
// the other settings hooks (useSoundPref).

import { useEffect, useState } from "react";

const KEY = "reviewPrefs.v1";

export type ReviewPrefs = {
  // When true, the pre-flip card shows a sound button and a
  // "Show pinyin" toggle. When false, the card is bare (just the
  // character) — the original behaviour.
  showFrontHints: boolean;
  // When true, new words in sentence exercises always have their pinyin
  // and a short meaning. When false, a Hint button shows them.
  wordHints: boolean;
  // When true, flashcards in Review have the English on the front. Lessons
  // have their own rule (src/lesson/opening.ts).
  englishFront: boolean;
};

const defaults: ReviewPrefs = {
  showFrontHints: true,
  wordHints: true,
  englishFront: false,
};

let state: ReviewPrefs | null = null;
const subs = new Set<() => void>();

export function load(): ReviewPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...defaults };
    const parsed = JSON.parse(raw) as Partial<ReviewPrefs>;
    return {
      showFrontHints:
        typeof parsed.showFrontHints === "boolean"
          ? parsed.showFrontHints
          : defaults.showFrontHints,
      wordHints:
        typeof parsed.wordHints === "boolean" ? parsed.wordHints : defaults.wordHints,
      englishFront: parsed.englishFront === true,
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

function change(part: Partial<ReviewPrefs>) {
  const next: ReviewPrefs = { ...ensure(), ...part };
  state = next;
  save(next);
  notify();
}

export const setShowFrontHints = (value: boolean): void => change({ showFrontHints: value });
export const setEnglishFront = (value: boolean): void => change({ englishFront: value });
export const setWordHints = (value: boolean): void => change({ wordHints: value });

export function useReviewPrefs(): ReviewPrefs {
  const [, bump] = useState(0);
  useEffect(() => {
    const n = () => bump((x) => x + 1);
    subs.add(n);
    return () => void subs.delete(n);
  }, []);
  return ensure();
}

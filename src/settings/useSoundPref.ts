// Per-context "read aloud" preferences (all default off), and the sounds for
// right and wrong answers, for taps, and the game music (on). Per-browser, like
// the other UI prefs; singleton + localStorage.

import { useSyncExternalStore } from "react";

export type SoundKind =
  | "effects"
  | "taps"
  | "sentenceWords"
  | "practiceAnswers"
  | "flashcards"
  | "stories"
  | "library"
  | "gameMusic"
  | "gamesQuestion"
  | "gamesRight"
  | "gamesWrong";
export type SoundPrefs = Record<SoundKind, boolean>;

const KEY = "sound.prefs.v1";
const DEFAULTS: SoundPrefs = {
  effects: true,
  taps: true,
  sentenceWords: false,
  practiceAnswers: false,
  flashcards: false,
  stories: false,
  library: false,
  gameMusic: true,
  gamesQuestion: false,
  gamesRight: false,
  gamesWrong: false,
};

let prefs: SoundPrefs | null = null;
const subs = new Set<() => void>();

function get(): SoundPrefs {
  if (prefs === null) {
    try {
      prefs = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
    } catch {
      prefs = { ...DEFAULTS };
    }
  }
  return prefs!;
}

export function getSoundOn(kind: SoundKind): boolean {
  return get()[kind] === true;
}

export function setSoundOn(kind: SoundKind, value: boolean): void {
  prefs = { ...get(), [kind]: value };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
  for (const fn of subs) fn();
}

function subscribe(fn: () => void) {
  subs.add(fn);
  return () => subs.delete(fn);
}

export function useSoundPrefs(): SoundPrefs {
  return useSyncExternalStore(subscribe, get, () => DEFAULTS);
}

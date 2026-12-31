// The settings that open from inside a session: only those that affect what is
// on that screen, each named by what it does there.

import type { SoundKind } from "./useSoundPref.ts";

export type Place = "flashcards" | "sentences" | "story";
export type SettingKey = SoundKind | "frontHints" | "wordHints";

export const PLACES: Record<Place, { title: string; settings: Array<[SettingKey, string]> }> = {
  flashcards: {
    title: "Flashcard settings",
    settings: [
      ["flashcards", "Say the word when you flip"],
      ["frontHints", "Sound and pinyin buttons on the front"],
      ["sentenceWords", "Say words you tap in the example"],
    ],
  },
  sentences: {
    title: "Sentence settings",
    settings: [
      ["wordHints", "Pinyin and English on new words"],
      ["effects", "Sounds for right and wrong"],
      ["practiceAnswers", "Say the answer"],
      ["sentenceWords", "Say words you tap or place"],
    ],
  },
  story: {
    title: "Story settings",
    settings: [["stories", "Say words you tap"]],
  },
};

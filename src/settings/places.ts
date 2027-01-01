// The settings that open from inside a session: only those that affect what is
// on that screen, each named by what it does there.

import type { SoundKind } from "./useSoundPref.ts";

export type Place = "review" | "flashcards" | "sentences" | "story";
export type SettingKey = SoundKind | "frontHints" | "wordHints" | "englishFront";

const FLASHCARDS: Array<[SettingKey, string]> = [
  ["flashcards", "Say the word when you flip"],
  ["frontHints", "Sound and pinyin buttons on the front"],
  ["sentenceWords", "Say words you tap in the example"],
];

export const PLACES: Record<Place, { title: string; settings: Array<[SettingKey, string]> }> = {
  review: { title: "Flashcard settings", settings: [["englishFront", "English on the front"], ...FLASHCARDS] },
  flashcards: { title: "Flashcard settings", settings: FLASHCARDS }, // in a lesson
  sentences: {
    title: "Sentence settings",
    settings: [
      ["wordHints", "Show hints on new words"],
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

import type { Sentence } from "../sentences/types.ts";
import type { Grade, Item, Result } from "./types.ts";

export type ExerciseProps = {
  item: Item;
  sentence: Sentence;
  result: Result | null; // set once answered
  onAnswer: (grade: Grade, picked?: string) => void;
  // Open the word card for a word in the sentence.
  onWordTap?: (word: string) => void;
  srcRef?: string; // audio ref for the sentence (answer tiles)
  // Advance to the next item (a self-grade answers and moves on
  // in one tap).
  onNext?: () => void;
  // Translate and read only: shows a Skip button until the answer is checked.
  onSkip?: () => void;
  // Listen only: shows a button for when there can be no sound.
  onCantListen?: () => void;
};

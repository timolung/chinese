import type { Sentence } from "../sentences/types.ts";
import type { Grade, Item, Result } from "./types.ts";

export type ExerciseProps = {
  item: Item;
  sentence: Sentence;
  result: Result | null; // set once answered
  onAnswer: (grade: Grade, picked?: string) => void;
};

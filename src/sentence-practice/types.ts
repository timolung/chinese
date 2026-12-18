import type { ReviewMode } from "../review/queries.ts";

export type ExerciseType = "fill" | "order" | "translate";
export type TypeChoice = ExerciseType | "mix";

export type Tile = { text: string; decoy: boolean };

export type Item = {
  wordId: string;
  word: string;
  type: ExerciseType;
  sentenceId: string;
  attempt: 1 | 2;
  // Precomputed at build time so re-renders don't reshuffle.
  choices?: string[]; // fill: 4 options incl. word
  tiles?: Tile[]; // order: shuffled real + decoy tiles
};

// correct: auto-correct or "Got it"; close: self-graded "Close";
// wrong: auto-wrong or "Missed".
export type Grade = "correct" | "close" | "wrong";

export type Result = { item: Item; grade: Grade; picked?: string };

export type Deck = { mode: ReviewMode; type: TypeChoice };

export type Rng = () => number;

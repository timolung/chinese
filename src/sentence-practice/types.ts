import type { Sentence } from "../sentences/types.ts";
import type { ReviewMode } from "../review/queries.ts";

// translate: English → Chinese. read: Chinese → English, lessons only so far.
// listen: order, but the sentence is heard instead of shown in English.
export type ExerciseType = "fill" | "order" | "listen" | "translate" | "read";
export type TypeChoice = Exclude<ExerciseType, "read"> | "mix";

export type Tile = { text: string; decoy: boolean };

export type Item = {
  wordId: string;
  word: string;
  type: ExerciseType;
  sentenceId: string;
  attempt: 1 | 2;
  // Precomputed at build time so re-renders don't reshuffle.
  choices?: string[]; // fill: options incl. every blank's answer
  // fill: indices into sentence.tok that are blanked, ascending. The
  // target's index is always included; a second known word may be too.
  blanks?: number[];
  tiles?: Tile[]; // order, listen: shuffled real + decoy tiles
  question?: Sentence; // order, in lessons: the line this one replies to
};

// correct: auto-correct or "Got it"; close: self-graded "Close";
// wrong: auto-wrong or "Missed".
export type Grade = "correct" | "close" | "wrong";

// picked: the chosen word (fill: per blank, joined with "|"; order, listen: the wrong
// tiles used when the word itself was left out).
export type Result = { item: Item; grade: Grade; picked?: string };

// What narrows any mode. No levels means every HSK level.
export type WordFilter = { section?: string; levels?: number[] };
export type DeckMode = ReviewMode | { kind: "all" };
export type Deck = { mode: DeckMode; type: TypeChoice; filter?: WordFilter };

export type Rng = () => number;

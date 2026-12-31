// What a sentence answer means in a lesson. A fill-in with any blank wrong is a miss, also
// when the word being practiced was right: the other can be one of the lesson's words.

import type { Outcome } from "../lesson/engine.ts";
import type { Grade, Item } from "../sentence-practice/types.ts";

const OUTCOME: Record<Grade, Outcome> = { correct: "correct", close: "partial", wrong: "miss" };

export const outcomeOf = (type: Item["type"], grade: Grade): Outcome =>
  type === "fill" && grade !== "correct" ? "miss" : OUTCOME[grade];

// The words of the other blanks filled in wrong. The practiced word has its own way back.
export function otherMissed(item: Item, tok: string[], picked = ""): string[] {
  if (item.type !== "fill") return [];
  const filled = picked.split("|");
  return (item.blanks ?? []).map((at) => tok[at]).filter((word, i) => word !== item.word && filled[i] !== word);
}

// What came up already, so it isn't repeated: the meanings words came back for, and the
// last grammar questions. In one synced progress row.

import { changeData, readData } from "../data/rowData.ts";
import type { Progress } from "../data/types.ts";

const ID = "extras";
const LATELY = 40;
type Saved = { meanings?: string[]; grammar?: string[] };

export const shownMeanings = (progress: Progress): Set<string> => new Set(readData<Saved>(progress[ID])?.meanings);
export const askedGrammarIds = (progress: Progress): Set<string> => new Set(readData<Saved>(progress[ID])?.grammar);

export const saveMeaning = (key: string): void =>
  changeData<Saved>(ID, (d) => ({ ...d, meanings: [...new Set([...(d?.meanings ?? []), key])] }));

export const saveGrammar = (sentence: string): void =>
  changeData<Saved>(ID, (d) => ({ ...d, grammar: [...(d?.grammar ?? []), sentence].slice(-LATELY) }));

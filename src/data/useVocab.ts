import type { Vocab } from "./types.ts";
import raw from "../../data/vocab.json";

const vocab: Vocab[] = raw as Vocab[];

export function useVocab(): Vocab[] {
  return vocab;
}

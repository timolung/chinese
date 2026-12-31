import { useMemo } from "react";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import { knownBy, type Known } from "./replies.ts";

export function useKnown(): Known {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  return useMemo(() => knownBy(vocab, progress), [vocab, progress]);
}

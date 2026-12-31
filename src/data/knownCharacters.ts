// Characters the user has met in words with the given statuses. Knowing 花
// from 花 and 园 from 公园 is what lets you read 花园.

import { useMemo } from "react";
import type { Progress, ReviewStatus, Vocab } from "./types.ts";
import { useProgress } from "./useProgress.ts";
import { useVocab } from "./useVocab.ts";

const HAN = /\p{Script=Han}/gu;

export function charactersOf(
  vocab: Vocab[],
  progress: Progress,
  statuses: ReviewStatus[],
): Set<string> {
  const out = new Set<string>();
  for (const v of vocab) {
    const status = progress[v.id]?.status;
    if (status && statuses.includes(status))
      for (const c of v.simplified.match(HAN) ?? []) out.add(c);
  }
  return out;
}

const MET: ReviewStatus[] = ["learned", "learning"];

// Characters in every word met so far, also ones still being learned.
export function useMetCharacters(): Set<string> {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  return useMemo(() => charactersOf(vocab, progress, MET), [vocab, progress]);
}

// Characters in learned words.
export function useKnownCharacters(): Set<string> {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  return useMemo(
    () => charactersOf(vocab, progress, ["learned"]),
    [vocab, progress],
  );
}

import { useMemo } from "react";
import { useProgress } from "../data/useProgress.ts";
import { useVocab, vocabById } from "../data/useVocab.ts";
import type { Vocab } from "../data/types.ts";
import { useSentenceCorpus } from "../sentences/useSentenceCorpus.ts";
import type { Corpus } from "../sentences/corpusStore.ts";
import type { BuildCtx } from "./buildItems.ts";

export type FullCtx = BuildCtx & { corpus: Corpus };

// Null until the sentence corpus has loaded.
export function useBuildCtx(): FullCtx | null {
  const corpus = useSentenceCorpus();
  const vocab = useVocab();
  const { data: progress } = useProgress();
  return useMemo(() => {
    if (!corpus) return null;
    const vocabByHeadword = new Map<string, Vocab>();
    for (const v of vocab) vocabByHeadword.set(v.simplified, v);
    return {
      corpus,
      vocab,
      vocabById: vocabById(),
      vocabByHeadword,
      progress,
      rng: Math.random,
    };
  }, [corpus, vocab, progress]);
}

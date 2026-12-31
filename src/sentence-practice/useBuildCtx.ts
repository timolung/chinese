import { useMemo } from "react";
import { useProgress } from "../data/useProgress.ts";
import { useVocab, vocabById } from "../data/useVocab.ts";
import type { Vocab } from "../data/types.ts";
import { useSentenceCorpus } from "../sentences/useSentenceCorpus.ts";
import type { Corpus } from "../sentences/corpusStore.ts";
import { reachedLevel } from "../data/reachedLevel.ts";
import { taughtMeanings } from "../word-card/taughtMeanings.ts";
import { useWordMeanings } from "../word-card/useWordMeanings.ts";
import type { BuildCtx } from "./buildItems.ts";

export type FullCtx = BuildCtx & { corpus: Corpus };

// Null until the sentence corpus has loaded.
export function useBuildCtx(): FullCtx | null {
  const corpus = useSentenceCorpus();
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const meanings = useWordMeanings(); // goes on without them
  return useMemo(() => {
    if (!corpus) return null;
    const vocabByHeadword = new Map<string, Vocab>();
    for (const v of vocab) vocabByHeadword.set(v.simplified, v);
    const level = reachedLevel(vocab, progress);
    return {
      corpus,
      vocab,
      vocabById: vocabById(),
      vocabByHeadword,
      progress,
      rng: Math.random,
      meanings: (word) => {
        const own = vocabByHeadword.get(word)?.hsk_level ?? 1;
        return taughtMeanings(meanings?.[word], Math.max(level, own));
      },
    };
  }, [corpus, vocab, progress, meanings]);
}

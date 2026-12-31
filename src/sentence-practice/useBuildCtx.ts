import { useMemo } from "react";
import { useProgress } from "../data/useProgress.ts";
import { useVocab, vocabById } from "../data/useVocab.ts";
import type { Vocab } from "../data/types.ts";
import { useSentenceCorpus } from "../sentences/useSentenceCorpus.ts";
import type { Corpus } from "../sentences/corpusStore.ts";
import { reachedLevel } from "../data/reachedLevel.ts";
import { useMeaningsHad } from "../word-card/useMeaningsHad.ts";
import { openSentences, splitMeanings } from "../word-card/meaningsHad.ts";
import { useWordMeanings, type WordMeaning } from "../word-card/useWordMeanings.ts";
import type { BuildCtx } from "./buildItems.ts";

export type FullCtx = BuildCtx & { corpus: Corpus };

// Null until the sentence corpus has loaded.
export function useBuildCtx(): FullCtx | null {
  const corpus = useSentenceCorpus();
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const meanings = useWordMeanings(); // goes on without them
  const had = useMeaningsHad();
  const words = useMemo(() => {
    const vocabByHeadword = new Map<string, Vocab>();
    for (const v of vocab) vocabByHeadword.set(v.simplified, v);
    const split = (word: string) =>
      splitMeanings(word, meanings?.[word], vocabByHeadword.get(word)?.hsk_level ?? 1, had);
    const locked = Object.keys(meanings ?? {})
      .map((word): [string, WordMeaning[]] => [word, split(word).locked])
      .filter(([, some]) => some.length > 0);
    return { vocabByHeadword, split, byWord: corpus && openSentences(corpus.byWord, locked) };
  }, [corpus, vocab, meanings, had]);
  return useMemo(() => {
    if (!corpus) return null;
    const { vocabByHeadword, split } = words;
    const level = reachedLevel(vocab, progress);
    return {
      corpus: { ...corpus, byWord: words.byWord ?? corpus.byWord },
      vocab,
      vocabById: vocabById(),
      vocabByHeadword,
      progress,
      rng: Math.random,
      meanings: (word) => split(word).open,
      coming: (word) => split(word).locked.filter((m) => m.hsk <= level),
    };
  }, [corpus, vocab, progress, words]);
}

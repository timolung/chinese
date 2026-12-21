import { useEffect, useSyncExternalStore } from "react";
import {
  getCorpusReady,
  loadCorpus,
  subscribeCorpus,
  type Corpus,
} from "./corpusStore.ts";

export function useSentenceCorpus(): Corpus | null {
  useEffect(() => {
    loadCorpus().catch(() => {});
  }, []);
  return useSyncExternalStore(subscribeCorpus, getCorpusReady, () => null);
}

// null while the corpus is loading.
export function useSentenceCount(word: string): number | null {
  const corpus = useSentenceCorpus();
  if (!corpus) return null;
  return corpus.byWord.get(word)?.length ?? 0;
}

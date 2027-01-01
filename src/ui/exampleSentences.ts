// The one example sentence of each word, for its card. A file of its own, fetched once the other
// sentences are here, as it is as big as the rest of the app.

import url from "../../data/sentences.json?url";
import { lazyJson } from "../breakdown-drilldown/lazyJson.ts";
import { subscribeCorpus } from "../sentences/corpusStore.ts";

export type SentenceEntry = {
  sentence_id: string;
  zh: string;
  pinyin: string;
  en: string;
  audio: string | null;
  hsk_level: number;
};

export const useExampleSentences = lazyJson<Record<string, SentenceEntry>>(url);

export function prefetchExamples(): void {
  const stop = subscribeCorpus(() => {
    stop();
    useExampleSentences.load().catch(() => {}); // a card tries again
  });
}

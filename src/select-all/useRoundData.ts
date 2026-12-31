// What the rounds are made from. Fetched once, on first use; null until then.

import { useMemo } from "react";
import rareUrl from "../../data/rare-readings.json?url";
import setsUrl from "../../data/similar-words.json?url";
import { lazyJson } from "../breakdown-drilldown/lazyJson.ts";
import { useWordReadings } from "../word-card/useWordReadings.ts";
import { useWordMeanings } from "../word-card/useWordMeanings.ts";
import { useVocab } from "../data/useVocab.ts";
import { useMeaningsHad } from "../word-card/useMeaningsHad.ts";
import { splitMeanings } from "../word-card/meaningsHad.ts";
import type { Data } from "./rounds.ts";

const useRare = lazyJson<Data["rare"]>(rareUrl);
const useSets = lazyJson<Data["sets"]>(setsUrl);

export function useRoundData(): Data | null {
  const readings = useWordReadings();
  const rare = useRare();
  const sets = useSets();
  const meanings = useWordMeanings(); // the round only has those the learner had
  const vocab = useVocab();
  const had = useMeaningsHad();
  return useMemo(() => {
    if (!readings || !rare || !sets || !meanings) return null;
    const level = new Map(vocab.map((v) => [v.simplified, v.hsk_level]));
    const open = Object.entries(meanings).map(([w, ms]) => [w, splitMeanings(w, ms, level.get(w) ?? 1, had).open]);
    return { readings, rare, sets, meanings: Object.fromEntries(open) };
  }, [readings, rare, sets, meanings, vocab, had]);
}

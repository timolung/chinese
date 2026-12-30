// What the rounds are made from. Fetched once, on first use; null until then.

import { useMemo } from "react";
import rareUrl from "../../data/rare-readings.json?url";
import setsUrl from "../../data/similar-words.json?url";
import { lazyJson } from "../breakdown-drilldown/lazyJson.ts";
import { useWordReadings } from "../word-card/useWordReadings.ts";
import type { Data } from "./rounds.ts";

const useRare = lazyJson<Data["rare"]>(rareUrl);
const useSets = lazyJson<Data["sets"]>(setsUrl);

export function useRoundData(): Data | null {
  const readings = useWordReadings();
  const rare = useRare();
  const sets = useSets();
  return useMemo(() => readings && rare && sets && { readings, rare, sets }, [readings, rare, sets]);
}

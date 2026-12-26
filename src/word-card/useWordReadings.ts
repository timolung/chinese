// The other readings of a word that has more than one (地 is dì "ground"
// but also de "-ly"). Hand-written in data/word-readings.json, ~20 KB;
// the usual reading stays in vocab.json. Fetched lazily once.

import wordReadingsUrl from "../../data/word-readings.json?url";
import { lazyJson } from "../breakdown-drilldown/lazyJson.ts";

export type WordReading = { pinyin: string; english: string[] };

export const useWordReadings =
  lazyJson<Record<string, WordReading[]>>(wordReadingsUrl);

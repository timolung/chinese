// Characters our words read more than one way (data/char-readings.json,
// built by scripts/build-char-readings.mjs, ~40 KB). Fetched lazily once.

import charReadingsUrl from "../../data/char-readings.json?url";
import { lazyJson } from "./lazyJson.ts";
import type { CharReading } from "./readings.ts";

export const useCharReadings =
  lazyJson<Record<string, CharReading[]>>(charReadingsUrl);

// React wrapper around cedictStore. Triggers the fetch on first use
// and re-renders when the map becomes available.

import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  getCedictReady,
  loadCedict,
  subscribeCedict,
} from "./cedictStore.ts";
import type { CedictEntry } from "../video/types.ts";

export function useCedict(): {
  ready: boolean;
  lookup: (word: string) => CedictEntry | null;
} {
  useEffect(() => {
    loadCedict().catch(() => {
      // If the fetch fails the UI just falls back to "no dictionary";
      // retry happens on the next hook mount since loadPromise stays
      // set but ready remains null. Acceptable for a static dataset.
    });
  }, []);
  const map = useSyncExternalStore(
    subscribeCedict,
    getCedictReady,
    () => null,
  );
  // Stable identity until `map` changes (once, at load). Downstream
  // memos (e.g. the segmenter dict in StoryReader) rely on this.
  const lookup = useCallback(
    (word: string) => (map ? (map.get(word) ?? null) : null),
    [map],
  );
  return { ready: map !== null, lookup };
}

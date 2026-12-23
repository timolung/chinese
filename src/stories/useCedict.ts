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
      // The page works without a dictionary; the next page that needs
      // it tries again.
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

// Notes the words tapped in the open story. Saved together, on leaving the
// story or the app: each save redraws the page, too slow to do on every tap.

import { useCallback, useEffect, useRef } from "react";
import { getProgress } from "../data/useProgress.ts";
import { addLookup } from "./lookups.ts";
import { readingId, readingOf, updateReading } from "./readingRow.ts";

const today = () => new Date().toDateString();

export function useLookups(storyId: string, isRead: boolean) {
  const taps = useRef<string[]>([]);

  const save = useCallback(
    (done: boolean) => {
      const words = taps.current;
      taps.current = [];
      const nothing = !done || !readingOf(getProgress(readingId(storyId))).lookups;
      if (words.length === 0 && nothing) return;
      updateReading(storyId, (r) => {
        let lookups = r.lookups;
        for (const w of words) lookups = addLookup(lookups, w, today(), isRead);
        if (lookups && done) lookups = { ...lookups, on: today(), done };
        return { ...r, lookups };
      });
    },
    [storyId, isRead],
  );

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") save(false);
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      save(false);
    };
  }, [save]);

  return {
    record: useCallback((word: string) => void taps.current.push(word), []),
    // Call when the story is marked read.
    finish: useCallback(() => save(true), [save]),
  };
}

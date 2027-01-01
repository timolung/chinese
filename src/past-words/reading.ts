// The words read in a lesson, until they are saved: at the end of a part, or when the lesson or the
// app is left. Every save rewrites all progress, so not after each sentence.

import { useEffect } from "react";
import { subscribeAuth } from "../data/auth.ts";
import { batchProgress, getProgress, updateProgress } from "../data/useProgress.ts";
import { readRows } from "./store.ts";

const read = new Map<string, number>();
subscribeAuth(() => read.clear()); // another account's words

export function noteRead(ids: string[], now = Date.now()): void {
  for (const id of ids) read.set(id, now);
}

export function saveReads(): void {
  const ids = readRows(read, getProgress).map(({ id }) => id);
  if (ids.length > 0)
    batchProgress(() => {
      for (const id of ids)
        updateProgress(id, (prev) => readRows(new Map([[id, read.get(id)!]]), () => prev)[0] ?? prev!);
    });
  read.clear();
}

// part: of which lesson and which part, so that it saves when that changes.
export function useSaveReads(part: string): void {
  useEffect(() => {
    const hidden = () => document.visibilityState === "hidden" && saveReads();
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      saveReads();
    };
  }, [part]);
}

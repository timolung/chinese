// data/story-chars.json, fetched and parsed once when a story page first
// needs it (written by scripts/rebuild-stories-index.mjs).

import storyCharsUrl from "../../data/story-chars.json?url";
import { parseCounts, type CharCounts, type StoryChars } from "./coverage.ts";

let loading: Promise<Map<string, CharCounts>> | null = null;

export function loadStoryChars(): Promise<Map<string, CharCounts>> {
  loading ??= fetch(storyCharsUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`story chars fetch failed: ${r.status}`);
      return r.json() as Promise<StoryChars>;
    })
    .then(
      (all) =>
        new Map(Object.entries(all).map(([id, s]) => [id, parseCounts(s)])),
    )
    .catch((e) => {
      loading = null; // allow retry
      throw e;
    });
  return loading;
}

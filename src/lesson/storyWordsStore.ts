// data/story-words.json, fetched once when a lesson first needs its story
// (written by scripts/rebuild-stories-index.mjs).

import storyWordsUrl from "../../data/story-words.json?url";
import type { StoryWords } from "./pickStory.ts";

let loading: Promise<StoryWords> | null = null;

export function loadStoryWords(): Promise<StoryWords> {
  loading ??= fetch(storyWordsUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`story words fetch failed: ${r.status}`);
      return r.json() as Promise<StoryWords>;
    })
    .catch((e) => {
      loading = null; // allow retry
      throw e;
    });
  return loading;
}

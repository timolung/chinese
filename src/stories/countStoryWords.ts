// Counts a story's words as seen, once the dictionary is in: without it,
// words are split wrongly and the wrong ones are counted. If it can't be
// loaded, nothing is counted.

import type { Vocab } from "../data/types.ts";
import { batchProgress, updateProgress } from "../data/useProgress.ts";
import { getMaxKeyLen, loadCedict } from "./cedictStore.ts";
import type { Story } from "./types.ts";
import { incrementCountersForStory, uniqueWordsInStory } from "./useStorySeenCounter.ts";

export async function countStoryWords(
  story: Story,
  vocabByHeadword: Map<string, Vocab>,
): Promise<void> {
  const cedict = await loadCedict().catch(() => null);
  if (!cedict) return;
  let maxLen = getMaxKeyLen();
  for (const w of vocabByHeadword.keys()) maxLen = Math.max(maxLen, w.length);
  const words = uniqueWordsInStory(story, {
    has: (w) => vocabByHeadword.has(w) || cedict.has(w),
    maxLen,
  });
  batchProgress(() =>
    incrementCountersForStory({
      words,
      vocabByHeadword,
      update: updateProgress,
      readBefore: false,
    }),
  );
}

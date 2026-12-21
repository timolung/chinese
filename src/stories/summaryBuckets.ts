// Pure bucket derivation for the story summary page. Given a story's
// unique words, the vocab lookup map, and the current progress snapshot,
// returns each word's bucket + resolved metadata (pinyin, english). The
// summary route composes these into lists and counts; this module has
// zero DOM and zero IO so it's easy to unit-test.

import type { Progress, ProgressRow, Vocab } from "../data/types.ts";
import { keyForWord } from "./useStorySeenCounter.ts";

export type Bucket = "known" | "familiar" | "new" | "unknown";

export const FAMILIAR_THRESHOLD = 10;

export type CedictLookup = (word: string) => {
  pinyin: string;
  english: string[];
} | null;

export type SummaryWord = {
  surface: string;
  key: string;
  // Present only for vocab-backed words. CEDICT-only matches have no
  // vocab id, so the summary won't link them to the word-detail page
  // (there's no flashcard content for them).
  vocabId: string | null;
  bucket: Bucket;
  pinyin: string;
  english: string[];
  seenCount: number; // 0 when no progress row or absent field
  status: ProgressRow["status"] | null;
};

export type BucketCounts = Record<Bucket, number>;

function classify(
  row: ProgressRow | null,
  seenCount: number,
): Bucket {
  if (row?.status === "learned") return "known";
  if (seenCount >= FAMILIAR_THRESHOLD) return "familiar";
  if (seenCount >= 1) return "new";
  // Spec: Unknown = "no progress row". A row with no reading
  // exposure and not SRS-learned also falls here — it has not been
  // encountered through reading yet.
  return "unknown";
}

export function deriveSummaryWords(args: {
  surfaces: string[];
  vocabByHeadword: Map<string, Vocab>;
  progress: Progress;
  cedictLookup: CedictLookup;
}): SummaryWord[] {
  const { surfaces, vocabByHeadword, progress, cedictLookup } = args;
  const out: SummaryWord[] = [];
  for (const surface of surfaces) {
    const key = keyForWord(surface, vocabByHeadword);
    const row = progress[key] ?? null;
    const seenCount = row?.story_seen_count ?? 0;
    const v = vocabByHeadword.get(surface);
    const cedict = v ? null : cedictLookup(surface);
    out.push({
      surface,
      key,
      vocabId: v ? v.id : null,
      bucket: classify(row, seenCount),
      pinyin: v?.pinyin ?? cedict?.pinyin ?? "",
      english: v?.english ?? cedict?.english ?? [],
      seenCount,
      status: row?.status ?? null,
    });
  }
  return out;
}

export function countBuckets(words: SummaryWord[]): BucketCounts {
  const counts: BucketCounts = {
    known: 0,
    familiar: 0,
    new: 0,
    unknown: 0,
  };
  for (const w of words) counts[w.bucket] += 1;
  return counts;
}

// First-time reading-exposure counter: when a story is marked read
// for the first time, bump story_seen_count on every unique HSK word in
// the story's text, on the word's own progress row. Other words can't be
// studied, and a row for each would outgrow the browser's storage.
//
// Toggling off/on later must not re-fire: the story's synced row, kept
// when it is marked unread, says it was read before.

import type { ProgressRow, Vocab } from "../data/types.ts";
import { segment } from "./segmenter.ts";
import type { Story } from "./types.ts";

type DictLike = {
  has: (w: string) => boolean;
  maxLen: number;
};

function rawTextForStory(story: Story): string[] {
  const parts: string[] = [];
  if (story.title_raw) parts.push(story.title_raw);
  else if (story.title_tokens)
    parts.push(story.title_tokens.map((t) => t.text).join(""));
  if (story.paragraphs_raw) parts.push(...story.paragraphs_raw);
  else if (story.paragraphs)
    for (const p of story.paragraphs)
      parts.push(p.tokens.map((t) => t.text).join(""));
  return parts;
}

// Walk the story's raw text through the shared segmenter and return
// every distinct word surface the reader would show. Punctuation is
// skipped. The dictionary the caller supplies determines segmentation.
export function uniqueWordsInStory(
  story: Story,
  dict: DictLike,
): string[] {
  const seen = new Set<string>();
  for (const text of rawTextForStory(story)) {
    for (const t of segment(text, dict)) {
      if (t.kind !== "word") continue;
      seen.add(t.text);
    }
  }
  return Array.from(seen);
}

// Resolve a surface word to the progress-row key:
// - vocab headword → vocab id (so the summary shares a row with SRS)
// - otherwise → the raw simplified hanzi (CEDICT-only words)
export function keyForWord(
  surface: string,
  vocabByHeadword: Map<string, Vocab>,
): string {
  const v = vocabByHeadword.get(surface);
  return v ? v.id : surface;
}

function bumpRow(
  prev: ProgressRow | null,
  id: string,
  nowIso: string,
): ProgressRow {
  if (prev) {
    return {
      ...prev,
      story_seen_count: (prev.story_seen_count ?? 0) + 1,
      story_last_seen: nowIso,
    };
  }
  return {
    id,
    starred: false,
    status: "new",
    ease: 2.5,
    interval_days: 0,
    reps: 0,
    due: nowIso,
    last_reviewed: "",
    review_count: 0,
    correct_count: 0,
    story_seen_count: 1,
    story_last_seen: nowIso,
  };
}

export type ProgressUpdater = (
  id: string,
  update: (prev: ProgressRow | null) => ProgressRow,
) => ProgressRow;

// First-time only: increment every unique HSK word's counter. The caller
// supplies `update` (normally updateProgress from useProgress.ts).
export function incrementCountersForStory(args: {
  words: string[];
  vocabByHeadword: Map<string, Vocab>;
  update: ProgressUpdater;
  now?: Date;
  readBefore: boolean; // on any device
}): { incrementedKeys: string[]; alreadyCounted: boolean } {
  const { words, vocabByHeadword, update } = args;
  if (args.readBefore) return { incrementedKeys: [], alreadyCounted: true };
  const nowIso = (args.now ?? new Date()).toISOString();
  const incrementedKeys: string[] = [];
  for (const w of words) {
    const key = vocabByHeadword.get(w)?.id;
    if (!key) continue;
    update(key, (prev) => bumpRow(prev, key, nowIso));
    incrementedKeys.push(key);
  }
  return { incrementedKeys, alreadyCounted: false };
}

export const __test__ = { bumpRow };

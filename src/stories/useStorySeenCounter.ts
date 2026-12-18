// First-time reading-exposure counter: when a story is marked read
// for the first time, bump story_seen_count on every unique word in
// the story's text. Toggling off/on later must not re-fire; a
// local-only "already counted" set guards against that.
//
// Key choice: a word with a vocab_id uses the id (same row as the
// SRS progress for that vocab entry). CEDICT-only words have no id
// and are keyed by their simplified-hanzi string, matching the
// existing story:<id> namespace pattern in useStoriesRead.

import type { ProgressRow, Vocab } from "../data/types.ts";
import { segment } from "./segmenter.ts";
import type { Story } from "./types.ts";

const COUNTED_KEY = "stories.counted.v1";

type DictLike = {
  has: (w: string) => boolean;
  maxLen: number;
};

function loadCounted(): Set<string> {
  try {
    const raw = localStorage.getItem(COUNTED_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as string[];
    return new Set(arr);
  } catch {
    return new Set();
  }
}

function saveCounted(s: Set<string>) {
  try {
    localStorage.setItem(COUNTED_KEY, JSON.stringify(Array.from(s)));
  } catch {
    /* ignore */
  }
}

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

// First-time only: increment every unique word's counter. Subsequent
// calls for the same storyId are no-ops against the local "ever
// counted" set so unmark/re-mark on this device does not double-count.
// The caller supplies `update` (normally updateProgress from
// useProgress.ts); tests pass a mock plus an in-memory countedSet.
export function incrementCountersForStory(args: {
  storyId: string;
  words: string[];
  vocabByHeadword: Map<string, Vocab>;
  update: ProgressUpdater;
  now?: Date;
  countedSet?: Set<string>;
  // True when the story already had a synced read row before this mark
  // (it was read on some device, so its words were counted there).
  readBeforeElsewhere?: boolean;
}): { incrementedKeys: string[]; alreadyCounted: boolean } {
  const { storyId, words, vocabByHeadword, update } = args;
  const counted = args.countedSet ?? loadCounted();
  if (counted.has(storyId) || args.readBeforeElsewhere) {
    if (!counted.has(storyId)) {
      counted.add(storyId);
      if (!args.countedSet) saveCounted(counted);
    }
    return { incrementedKeys: [], alreadyCounted: true };
  }
  const nowIso = (args.now ?? new Date()).toISOString();
  const incrementedKeys: string[] = [];
  for (const w of words) {
    const key = keyForWord(w, vocabByHeadword);
    update(key, (prev) => bumpRow(prev, key, nowIso));
    incrementedKeys.push(key);
  }
  counted.add(storyId);
  if (!args.countedSet) saveCounted(counted);
  return { incrementedKeys, alreadyCounted: false };
}

export const __test__ = { bumpRow, loadCounted, saveCounted, COUNTED_KEY };

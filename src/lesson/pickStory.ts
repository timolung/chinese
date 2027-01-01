// The story that closes a lesson: of those the learner can read, the one with
// the most of its words. A long story opens in parts, and a lesson asks for one
// of them, so there a word only counts if it is used often enough to be in most
// parts.

import { isFirstStory } from "../data/firstLessons.ts";
import type { Vocab } from "../data/types.ts";

// The parts of a story index entry used here.
export type StoryMeta = {
  id: string;
  title_zh: string;
  title_en: string | null;
  hsk_level: number;
  section: string;
  word_count: number;
};

// storyId → wordId → times used (data/story-words.json).
export type StoryWords = Record<string, Record<string, number>>;

export type StoryPick = { story: StoryMeta; wordIds: string[] };

export const MIN_READABLE = 90; // percent
const EASY = 95; // and those readable this well come first

// Pages of a book that aren't a story: discussion questions, contents, a table.
const NOT_A_STORY = new Set([
  "xiyouji-hsk3-ch19",
  "chuci-hsk5-ch01",
  "tangshi-hsk5-ch01",
  "tangshi-hsk5-ch12",
]);

// The stories readable enough to choose from. pctOf: how much of a story the
// learner can read.
export function readableStories(
  stories: StoryMeta[],
  pctOf: (storyId: string) => number,
): StoryMeta[] {
  return stories.filter((s) => !NOT_A_STORY.has(s.id) && pctOf(s.id) >= MIN_READABLE);
}

// About how many parts the story opens in (src/stories/storyParts.ts cuts by
// characters, which the index doesn't have).
export function partsIn(story: StoryMeta): number {
  return story.word_count > 2200 ? Math.round(story.word_count / 1300) : 1;
}

function commonest(values: Array<string | undefined>): string | undefined {
  const n = new Map<string, number>();
  for (const v of values) if (v) n.set(v, (n.get(v) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
}

const shareOf = (ids: string[], is: (id: string) => boolean) => (ids.length ? ids.filter(is).length / ids.length : 0);

export function pickStory(
  words: Vocab[],
  stories: StoryMeta[],
  storyWords: StoryWords,
  isWaiting: (wordId: string) => boolean = () => false, // past words that should come back
): StoryPick | null {
  if (stories.length === 0 || words.length === 0) return null;
  const level = words.reduce((n, w) => n + w.hsk_level, 0) / words.length;
  const all = stories.map((story) => {
    const counts = storyWords[story.id] ?? {};
    const enough = partsIn(story);
    const wordIds = words.map((w) => w.id).filter((id) => counts[id] >= enough);
    return {
      story,
      wordIds,
      uses: wordIds.reduce((n, id) => n + counts[id], 0),
      distance: Math.abs(story.hsk_level - level),
      // The share of its words, not how many, or the longest story would nearly always win.
      waiting: shareOf(Object.keys(counts).filter((id) => counts[id] >= enough), isWaiting),
    };
  });
  // The first stories are always readable and the shortest, so without this they
  // would come back in every later lesson no other story fits.
  const scored = all.filter((s) => s.wordIds.length > 0 || !isFirstStory(s.story.id));
  if (scored.length === 0) return null;
  let pool = scored;
  if (scored.every((s) => s.wordIds.length === 0)) {
    const section = commonest(words.map((w) => w.section));
    const sameSection = scored.filter((s) => s.story.section === section);
    if (sameSection.length) pool = sameSection;
  }
  const [best] = [...pool].sort(
    (a, b) =>
      b.wordIds.length - a.wordIds.length ||
      a.distance - b.distance ||
      b.waiting - a.waiting ||
      b.uses - a.uses ||
      a.story.word_count - b.story.word_count ||
      a.story.id.localeCompare(b.story.id),
  );
  return { story: best.story, wordIds: best.wordIds };
}

// The one to offer: not one of the last lessons, unless there is no other, and an easy one if
// it has a word of the lesson.
export function chooseStory(
  words: Vocab[],
  stories: StoryMeta[],
  storyWords: StoryWords,
  { pctOf, lately, openedId, isWaiting }: {
    pctOf: (storyId: string) => number;
    lately: string[]; // the stories of the last lessons
    openedId?: string; // opened from this lesson before: offered again
    isWaiting?: (wordId: string) => boolean;
  },
): StoryPick | null {
  const readable = readableStories(stories, pctOf);
  const pick = (pool: StoryMeta[]) => pickStory(words, pool, storyWords, isWaiting);
  const opened = readable.filter((s) => s.id === openedId);
  if (opened.length) return pick(opened);
  const best = (pool: StoryMeta[]) => {
    const easy = pick(pool.filter((s) => pctOf(s.id) >= EASY));
    return easy?.wordIds.length ? easy : pick(pool);
  };
  return best(readable.filter((s) => !lately.includes(s.id))) ?? best(readable);
}

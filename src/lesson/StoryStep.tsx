// Last part of a lesson: a story the learner can read, with as many of its
// words as possible. If none is readable yet, the lesson finishes without one.

import { useEffect, useState } from "react";
import storiesIndex from "../../data/stories.index.json";
import type { Vocab } from "../data/types.ts";
import { PARTS } from "./engine.ts";
import {
  MIN_READABLE,
  partsIn,
  pickStory,
  readableStories,
  type StoryMeta,
  type StoryPick,
  type StoryWords,
} from "./pickStory.ts";
import { loadStoryWords } from "./storyWordsStore.ts";

const stories = storiesIndex as StoryMeta[];

export type Readability = {
  status: "loading" | "ready" | "failed";
  pctOf: (storyId: string) => number;
  retry: () => void;
};

export function StoryStep({
  words,
  readability,
  openedId,
  onRead,
  onSkip,
}: {
  words: Vocab[];
  readability: Readability;
  openedId?: string; // opened from here before: offered again if readable
  onRead: (storyId: string) => void;
  onSkip: () => void; // finish the lesson without it
}) {
  const [storyWords, setStoryWords] = useState<StoryWords | null>(null);
  // undefined: not looked yet. null: no story is readable enough.
  const [pick, setPick] = useState<StoryPick | null>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    loadStoryWords().then(
      (sw) => !cancelled && setStoryWords(sw),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Picked once, so a sync doesn't swap the story on screen.
  const { status, pctOf } = readability;
  useEffect(() => {
    if (pick || !storyWords || status !== "ready") return;
    const pool = readableStories(stories, pctOf);
    const opened = pool.filter((s) => s.id === openedId);
    setPick(pickStory(words, opened.length > 0 ? opened : pool, storyWords));
  }, [pick, storyWords, status, pctOf, openedId, words]);

  const skip = (
    <button
      onClick={onSkip}
      className="flex-1 rounded-md border border-border bg-surface px-4 py-3 text-sm font-medium text-text transition-colors hover:border-accent-border hover:text-accent"
    >
      Skip story
    </button>
  );

  if (failed || status === "failed")
    return (
      <div className="space-y-3 text-sm text-text-muted">
        <p>Couldn't load the story.</p>
        <div className="flex gap-2">
          {skip}
          <button
            onClick={() => {
              if (failed) setAttempt((n) => n + 1);
              if (status === "failed") readability.retry();
            }}
            className="flex-1 rounded-md border border-accent-border bg-accent-bg px-4 py-3 text-sm font-medium text-accent-fg"
          >
            Try again
          </button>
        </div>
      </div>
    );
  if (pick === undefined)
    return <p className="text-sm text-text-dim">Finding your story…</p>;
  if (!pick)
    return (
      <div className="space-y-5">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-text-dim">
            Part {PARTS - 1} complete
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-tight sm:text-4xl">
            No stories ready to read yet
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            Lessons end with a story once you can read {MIN_READABLE}% of one.
            Keep learning words and you'll get there.
          </p>
        </div>
        <button
          onClick={onSkip}
          className="w-full rounded-md border border-accent-border bg-accent-bg px-4 py-3 text-sm font-medium text-accent-fg"
        >
          Finish lesson
        </button>
      </div>
    );

  const { story } = pick;
  const covered = words.filter((w) => pick.wordIds.includes(w.id));
  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-text-dim">
          Part {PARTS - 1} complete
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Last part: read a story
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          {covered.length === 0
            ? "No story at your level uses these words yet, so here is another one."
            : covered.length === words.length
              ? "It uses every word from this lesson."
              : `It uses ${covered.length} of your ${words.length} words.`}
          {partsIn(story) > 1 ? " It's a long one, so one part is enough." : ""}
        </p>
      </div>
      <div className="space-y-3 rounded-lg border border-border bg-surface p-5">
        <div>
          <p className="zh text-3xl text-text">{story.title_zh}</p>
          {story.title_en ? (
            <p className="mt-1 font-display text-sm italic text-text-muted">
              {story.title_en}
            </p>
          ) : null}
          <p className="mt-1 text-xs text-text-dim">
            HSK {story.hsk_level === 7 ? "7+" : story.hsk_level} ·{" "}
            {story.word_count} words · {pctOf(story.id)}% readable
          </p>
        </div>
        {covered.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {covered.map((w) => (
              <li
                key={w.id}
                className="zh rounded-sm border border-accent-border bg-accent-bg px-2 py-0.5 text-lg text-accent-fg"
              >
                {w.simplified}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="flex gap-2">
        {skip}
        <button
          onClick={() => onRead(story.id)}
          className="flex-1 rounded-md border border-accent-border bg-accent-bg px-4 py-3 text-sm font-medium text-accent-fg"
        >
          Read story
        </button>
      </div>
    </div>
  );
}

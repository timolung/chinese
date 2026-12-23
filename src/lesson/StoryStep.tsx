// Last step of a lesson: the story that uses the most of its words.

import { useEffect, useState } from "react";
import storiesIndex from "../../data/stories.index.json";
import type { Vocab } from "../data/types.ts";
import { pickStory, type StoryMeta, type StoryPick } from "./pickStory.ts";
import { loadStoryWords } from "./storyWordsStore.ts";

const stories = storiesIndex as StoryMeta[];

// pickStory favors word matches over level, so long advanced stories
// would win every lesson. Cap at the lesson's own level (HSK 3 minimum).
function storiesFor(words: Vocab[]): StoryMeta[] {
  const level = words.reduce((n, w) => n + w.hsk_level, 0) / words.length;
  const cap = Math.max(3, Math.ceil(level));
  return stories.filter((s) => s.hsk_level <= cap);
}

export function StoryStep({
  words,
  onRead,
  onSkip,
}: {
  words: Vocab[];
  onRead: (storyId: string) => void;
  onSkip: () => void; // finish the lesson without it
}) {
  const [pick, setPick] = useState<StoryPick | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    loadStoryWords().then(
      (sw) => !cancelled && setPick(pickStory(words, storiesFor(words), sw)),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
    // The words of a lesson never change; retry on demand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const skip = (
    <button
      onClick={onSkip}
      className="flex-1 rounded-md border border-border bg-surface px-4 py-3 text-sm font-medium text-text transition-colors hover:border-accent-border hover:text-accent"
    >
      Skip story
    </button>
  );

  if (failed)
    return (
      <div className="space-y-3 text-sm text-text-muted">
        <p>Couldn't load the story.</p>
        <div className="flex gap-2">
          {skip}
          <button
            onClick={() => setAttempt((n) => n + 1)}
            className="flex-1 rounded-md border border-accent-border bg-accent-bg px-4 py-3 text-sm font-medium text-accent-fg"
          >
            Try again
          </button>
        </div>
      </div>
    );
  if (!pick)
    return <p className="text-sm text-text-dim">Finding your story…</p>;

  const { story } = pick;
  const covered = words.filter((w) => pick.wordIds.includes(w.id));
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Last step: read a story
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          {covered.length === 0
            ? "No story uses these words yet, so here is one on a similar topic."
            : covered.length === words.length
              ? "It uses every word from this lesson."
              : `It uses ${covered.length} of your ${words.length} words.`}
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
            {story.word_count} words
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

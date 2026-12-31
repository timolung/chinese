// Readability scores for the current user, recomputed as words are learned.

import { useCallback, useEffect, useMemo, useState } from "react";
import { isFirstStory } from "../data/firstLessons.ts";
import { useKnownCharacters, useMetCharacters } from "../data/knownCharacters.ts";
import { scoreStory, type CharCounts, type Score } from "./coverage.ts";
import { loadStoryChars } from "./storyCharsStore.ts";

export function useStoryCoverage(): {
  status: "loading" | "ready" | "failed";
  scoreOf: (storyId: string) => Score | null;
  retry: () => void;
} {
  const known = useKnownCharacters();
  const met = useMetCharacters();
  const [stories, setStories] = useState<Map<string, CharCounts> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    loadStoryChars().then(
      (s) => !cancelled && setStories(s),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Scored on demand: the reader needs one story, the gallery all of them.
  const scoreOf = useMemo(() => {
    const cache = new Map<string, Score | null>();
    return (id: string) => {
      const s = stories?.get(id);
      if (!s) return null;
      if (!cache.has(id)) cache.set(id, scoreStory(s, isFirstStory(id) ? met : known));
      return cache.get(id)!;
    };
  }, [stories, known, met]);

  return {
    status: stories ? "ready" : failed ? "failed" : "loading",
    scoreOf,
    retry: useCallback(() => setAttempt((n) => n + 1), []),
  };
}

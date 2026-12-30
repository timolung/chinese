// The questions of one story, from data/story-quiz/<story id>.json. Not every
// story has them.

import { useEffect, useState } from "react";
import type { Quiz } from "./quiz.ts";

const loaders = import.meta.glob<Quiz>("../../data/story-quiz/*.json", { import: "default" });
const loaderOf = (id: string) => loaders[`../../data/story-quiz/${id}.json`];

export const hasQuiz = (id: string): boolean => !!loaderOf(id);

// null while loading. "failed" is usually a tab left open across a deploy.
export function useStoryQuiz(id: string): Quiz | "failed" | null {
  const [quiz, setQuiz] = useState<Quiz | "failed" | null>(null);
  useEffect(() => {
    let cancelled = false;
    setQuiz(null);
    loaderOf(id)?.().then(
      (q) => !cancelled && setQuiz(q),
      () => !cancelled && setQuiz("failed"),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);
  return quiz;
}

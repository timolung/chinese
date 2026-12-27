// Start a lesson on the words "Learn 5 new" would pick right now.

import { useNextFive } from "./useNextFive.ts";
import { useStartLesson } from "./useStartLesson.ts";

export { LESSON_PATH } from "./useStartLesson.ts";

export function useNewLesson(): {
  available: boolean;
  wordIds: string[];
  start: () => void;
} {
  const { path } = useNextFive();
  const startLesson = useStartLesson();
  return { available: path.length > 0, wordIds: path, start: () => startLesson(path) };
}

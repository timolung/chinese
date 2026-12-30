// To the questions about a story that has been read, if it has any. In a lesson
// LessonStoryBar leads there instead.

import { Link } from "react-router-dom";
import { useLessonStory } from "../lesson/useLessonStory.ts";
import { hasQuiz } from "../story-quiz/useStoryQuiz.ts";

export function StoryQuestionsLink({ id }: { id: string }) {
  const lesson = useLessonStory();
  if (!hasQuiz(id) || lesson?.storyId === id) return null;
  return (
    <Link
      to={`/stories/${id}/questions`}
      className="flex min-h-11 w-full items-center justify-center rounded-lg border border-accent-border bg-accent-bg px-4 py-3 text-sm font-medium text-accent-fg"
    >
      Questions about the story
    </Link>
  );
}

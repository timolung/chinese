// The questions about a story, one at a time until each has been answered right.
// In a lesson the ones left are saved with it, and LessonStoryBar finishes the
// lesson from here. Never changes what is read or any word's schedule.

import { useEffect, useRef, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { recordActivity } from "../data/activity.ts";
import { answerSound, newStreak } from "../feedback/answerSound.ts";
import { afterQuestion } from "../lesson/fire.ts";
import { useLessonRuns } from "../lesson/runStore.ts";
import { useLessonStory } from "../lesson/useLessonStory.ts";
import { ExitPanda } from "../panda/ExitPanda.tsx";
import { PandaCheer } from "../panda/PandaCheer.tsx";
import { rawParagraphs } from "../stories/rawText.ts";
import type { Story } from "../stories/types.ts";
import { useStory } from "../stories/useStory.ts";
import { QuestionView } from "../story-quiz/QuestionView.tsx";
import { afterAnswer, allLeft, type Quiz } from "../story-quiz/quiz.ts";
import { hasQuiz, useStoryQuiz } from "../story-quiz/useStoryQuiz.ts";
import { BackLink } from "../ui/BackLink.tsx";
import { LoadFailed } from "../ui/LoadFailed.tsx";

export function StoryQuestions() {
  const { id = "" } = useParams<{ id: string }>();
  const { story, status } = useStory(id);
  const quiz = useStoryQuiz(id);
  if (!hasQuiz(id)) return <Navigate to={`/stories/${id}`} replace />;
  if (quiz === "failed" || status === "failed")
    return <LoadFailed message="Couldn't load the questions." />;
  if (!quiz || !story) return <p className="text-sm text-text-dim">Loading questions…</p>;
  return <Questions key={id} story={story} quiz={quiz} />;
}

function Questions({ story, quiz }: { story: Story; quiz: Quiz }) {
  const lesson = useLessonStory();
  const { runs, save } = useLessonRuns();
  const lessonId = lesson?.storyId === story.id ? lesson.lessonId : null;
  const [left, setLeft] = useState(() => {
    const saved = lessonId ? runs[lessonId].quiz : undefined;
    return saved?.storyId === story.id ? saved.left : allLeft(quiz);
  });
  const missed = useRef(0);
  const [asked, setAsked] = useState(0);
  useEffect(newStreak, []);

  if (left.length === 0)
    return (
      <div className="flex items-center justify-between gap-3">
        <div>
          <BackLink to={`/stories/${story.id}`} label="Story" />
          <h1 className="mt-4 font-display text-3xl font-medium tracking-tight">Story understood</h1>
          <p className="mt-2 text-sm text-text-muted">
            {quiz.length} questions right
            {missed.current === 0 ? "." : `, after ${missed.current} ${missed.current === 1 ? "miss" : "misses"}.`}
          </p>
        </div>
        <PandaCheer />
      </div>
    );
  const question = quiz[left[0]];
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-sm text-text-muted">
        <ExitPanda><BackLink to={`/stories/${story.id}`} label="Story" /></ExitPanda>
        <span>{left.length} left</span>
      </div>
      <QuestionView
        key={asked}
        question={question}
        paragraph={rawParagraphs(story)[question.para]}
        onAnswer={(right) => {
          recordActivity("drill");
          answerSound(right);
          if (!right) missed.current++;
          if (lesson && lessonId)
            save(lessonId, { run: { ...lesson.run, fire: afterQuestion(lesson.run.fire, right) } });
        }}
        onNext={(right) => {
          const next = afterAnswer(left, right);
          setLeft(next);
          setAsked(asked + 1);
          if (lessonId) save(lessonId, { quiz: { storyId: story.id, left: next } });
        }}
      />
    </div>
  );
}

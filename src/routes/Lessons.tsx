// More ways to start a lesson, and all past lessons in a list.

import { useLocation, useNavigate } from "react-router-dom";
import { LessonList } from "../lesson/LessonList.tsx";
import { useNewLesson } from "../lesson/useNewLesson.ts";
import { useReviewLesson } from "../lesson/useReviewLesson.ts";
import { WordsPreview } from "../lesson/WordsPreview.tsx";
import { ModeCard } from "../review/ModeCard.tsx";
import { BackLink } from "../ui/BackLink.tsx";
import { LESSONS_PATH } from "../ui/lessonNavigation.ts";
import { jumpPath } from "./LessonDetails.tsx";

export function Lessons() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const fresh = useNewLesson();
  const review = useReviewLesson();
  return (
    <div className="space-y-6">
      <BackLink
        to={LESSONS_PATH}
        label="Back to Lessons"
        historyLabel="Back to Lessons"
        followHistory={state?.fromLessonTown === true}
      />
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          More lessons
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Each part starts with flashcards, then you practise sentences or read a story.
          Words you miss come back; words you know move on.
        </p>
      </div>
      <section className="grid gap-3 sm:grid-cols-2">
        <ModeCard
          title="New lesson"
          hint={
            fresh.available ? (
              <WordsPreview ids={fresh.wordIds} />
            ) : (
              "Every word has been seen"
            )
          }
          disabled={!fresh.available}
          onClick={fresh.start}
        />
        <ModeCard
          title="Lesson from a photo"
          hint="Take or choose a photo and pick your words"
          disabled={false}
          onClick={() => navigate("/review/lessons/photo")}
        />
        <ModeCard
          title="Test my level"
          hint="About 2 minutes, then jump to your HSK level"
          disabled={false}
          onClick={() => navigate(jumpPath())}
        />
        <ModeCard
          title={
            review.section ? `Review lesson · ${review.section}` : "Review lesson"
          }
          hint={
            review.available
              ? "Words you know, weakest first"
              : "No words learned yet"
          }
          disabled={!review.available}
          onClick={review.start}
        />
      </section>
      <LessonList />
    </div>
  );
}

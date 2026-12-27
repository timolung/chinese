// Behind "More" on the Lessons tab: other ways to start a lesson, and all of them in a list.

import { LessonList } from "../lesson/LessonList.tsx";
import { useNewLesson } from "../lesson/useNewLesson.ts";
import { useReviewLesson } from "../lesson/useReviewLesson.ts";
import { WordsPreview } from "../lesson/WordsPreview.tsx";
import { YourWordsTile } from "../lesson/YourWordsTile.tsx";
import { ModeCard } from "../review/ModeCard.tsx";
import { BackLink } from "../ui/BackLink.tsx";

export function Lessons() {
  const fresh = useNewLesson();
  const review = useReviewLesson();
  return (
    <div className="space-y-6">
      <BackLink to="/review/lessons" label="Lessons" />
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          More lessons
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Five words from flashcards to sentences to a story, in three parts.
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
        <YourWordsTile />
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

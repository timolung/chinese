// The page of one lesson: its town, words and what can be done with it.

import { Navigate, useParams } from "react-router-dom";
import { vocabById } from "../data/useVocab.ts";
import { wordIdsOf } from "../lesson/lessonRows.ts";
import { BackLink } from "../ui/BackLink.tsx";
import { LESSONS_PATH } from "../ui/lessonNavigation.ts";
import { LessonDetails } from "./LessonDetails.tsx";
import { OneLessonTown } from "./LessonTownView.tsx";

export function LessonSummary() {
  const { lessonId = "" } = useParams<{ lessonId: string }>();
  if (!wordIdsOf(lessonId).some((id) => vocabById().has(id))) return <Navigate to={LESSONS_PATH} replace />;
  return (
    <div className="space-y-6">
      <BackLink to={LESSONS_PATH} label="Lessons" />
      <LessonDetails id={lessonId} title="font-display text-3xl font-medium tracking-tight sm:text-4xl" />
      <div className="mx-auto max-w-md overflow-hidden rounded-lg">
        <OneLessonTown id={lessonId} />
      </div>
    </div>
  );
}

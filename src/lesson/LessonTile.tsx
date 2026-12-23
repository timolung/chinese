// Learn page tile: start a new lesson, or carry on with the last one.

import { useNavigate } from "react-router-dom";
import { ModeCard } from "../review/ModeCard.tsx";
import { latestInProgress, useLessonRuns } from "./runStore.ts";
import { LESSON_PATH, useNewLesson } from "./useNewLesson.ts";

export function LessonTile() {
  const navigate = useNavigate();
  const { runs, open } = useLessonRuns();
  const { available, start } = useNewLesson();
  const current = latestInProgress(runs);

  if (current) {
    const { words } = runs[current].run;
    const finished = words.filter((w) => w.state !== "active").length;
    return (
      <ModeCard
        title="Continue lesson"
        hint={
          finished === words.length
            ? "Only the story left"
            : `${finished} of ${words.length} words finished`
        }
        disabled={false}
        onClick={() => {
          open(current);
          navigate(LESSON_PATH);
        }}
      />
    );
  }
  return (
    <ModeCard
      title="New lesson"
      hint={
        available
          ? "New words: flashcards, sentences, then a story"
          : "Every word has been seen"
      }
      disabled={!available}
      onClick={start}
    />
  );
}

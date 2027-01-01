// A flashcard of a word from outside the lesson, mixed in.

import type { ReactNode } from "react";
import { recordActivity } from "../data/activity.ts";
import type { Vocab } from "../data/types.ts";
import { getProgress, updateProgress } from "../data/useProgress.ts";
import { FlashStep } from "../lesson/FlashStep.tsx";
import { applyExtraRating, extraRating } from "../lesson/schedule.ts";
import { withAnswer } from "../past-words/store.ts";
import type { Rating } from "../review/sm2.ts";
import { waitsFor } from "../review/waits.ts";

export function LessonMixedCard({
  card,
  like,
  header,
  saved,
  onRated,
}: {
  card: Vocab;
  like?: string; // the lesson word it looks like
  header: ReactNode;
  saved: () => boolean; // a second tap
  onRated: (rating: Rating) => void;
}) {
  const { id } = card;
  return (
    <div className="session-viewport flex flex-col pt-3">
      {header}
      <FlashStep
        card={card}
        note={`Not in this lesson${like ? `. Looks like ${like}` : ""}`}
        waits={waitsFor(getProgress(id), id, (r) => extraRating(getProgress(id), r))}
        onRate={(rating) => {
          if (saved()) return;
          updateProgress(id, (prev) => withAnswer(prev, applyExtraRating(prev, id, rating), rating !== "again"));
          recordActivity("card");
          onRated(rating);
        }}
      />
    </div>
  );
}

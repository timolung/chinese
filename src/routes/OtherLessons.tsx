// Lessons that aren't on the road at Home, as tiles: from a photo, or with words you know.

import { useNavigate } from "react-router-dom";
import { useReviewLesson } from "../lesson/useReviewLesson.ts";
import { ModeCard } from "../review/ModeCard.tsx";

export function OtherLessons() {
  const navigate = useNavigate();
  const review = useReviewLesson();
  return (
    <>
      <ModeCard
        title="Lesson from a photo"
        hint="Take or choose a photo and pick your words"
        disabled={false}
        onClick={() => navigate("/review/lessons/photo")}
      />
      <ModeCard
        title={review.section ? `Review lesson · ${review.section}` : "Review lesson"}
        hint={review.available ? "Words you know, weakest first" : "No words learned yet"}
        disabled={!review.available}
        onClick={review.start}
      />
    </>
  );
}

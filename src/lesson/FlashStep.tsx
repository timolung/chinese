// One flashcard in a lesson. Same card as a flashcard session.

import { useEffect, useState } from "react";
import type { Vocab } from "../data/types.ts";
import { CardDetail } from "../review/CardDetail.tsx";
import { RatingBar } from "../review/RatingRow.tsx";
import { ReviewCard } from "../review/ReviewCard.tsx";
import type { Rating } from "../review/sm2.ts";
import type { Waits } from "../review/waits.ts";
import { autoSpeak } from "../speech/autoSpeak.ts";

export function FlashStep({
  card,
  note,
  waits,
  onRate,
}: {
  card: Vocab;
  note?: string; // under the card, once flipped
  waits: Waits;
  onRate: (rating: Rating) => void;
}) {
  const [flipped, setFlipped] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <>
      <ReviewCard
        card={card}
        flipped={flipped}
        onFlip={() => {
          setFlipped(true);
          autoSpeak("flashcards", card.simplified);
        }}
      />
      {flipped ? (
        <>
          {note ? <p className="mt-3 text-center text-sm text-text-muted">{note}</p> : null}
          <CardDetail card={card} />
          <RatingBar onRate={onRate} waits={waits} />
        </>
      ) : (
        <p className="mt-4 text-center text-sm text-text-dim">
          Tap the card to reveal.
        </p>
      )}
    </>
  );
}

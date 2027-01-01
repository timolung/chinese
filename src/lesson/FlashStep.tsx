// One flashcard in a lesson. Same card as a flashcard session.

import { useLayoutEffect, useState } from "react";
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
  english,
  waits,
  onRate,
}: {
  card: Vocab;
  note?: string; // under the card, once flipped
  english?: boolean; // on the front
  waits: Waits;
  onRate: (rating: Rating) => void;
}) {
  const [flipped, setFlipped] = useState(false);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <>
      <div className={`flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain ${flipped ? "" : "pb-thumb"}`}>
        <ReviewCard
          card={card}
          flipped={flipped}
          english={english}
          onFlip={() => {
            setFlipped(true);
            autoSpeak("flashcards", card.simplified);
          }}
        />
        {flipped ? (
          <>
            {note ? <p className="mt-3 text-center text-sm text-text-muted">{note}</p> : null}
            <CardDetail card={card} />
          </>
        ) : (
          <p className="mt-4 text-center text-sm text-text-dim">
            Tap the card to reveal.
          </p>
        )}
      </div>
      {flipped ? <RatingBar onRate={onRate} waits={waits} /> : null}
    </>
  );
}

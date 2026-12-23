// Again / Hard / Good / Easy, fixed to the bottom of a revealed card.

import type { Rating } from "./sm2.ts";

export function RatingBar({ onRate }: { onRate: (r: Rating) => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 backdrop-blur">
      <div
        className="mx-auto max-w-3xl px-4 pt-6 pb-6"
        style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
      >
        <RatingRow onRate={onRate} />
      </div>
    </div>
  );
}

function RatingRow({ onRate }: { onRate: (r: Rating) => void }) {
  const buttons: Array<{
    rating: Rating;
    label: string;
    hint: string;
    style: string;
  }> = [
    {
      rating: "again",
      label: "Again",
      hint: "<1d",
      style: "border-[var(--warn)]/50 bg-[var(--warn)]/15 text-[var(--warn)] hover:bg-[var(--warn)]/25",
    },
    {
      rating: "hard",
      label: "Hard",
      hint: "soon",
      style: "border-[var(--highlight)]/50 bg-[var(--highlight)]/15 text-[var(--highlight)] hover:bg-[var(--highlight)]/25",
    },
    {
      rating: "good",
      label: "Good",
      hint: "next",
      style: "border-[var(--accent)]/50 bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)]/25",
    },
    {
      rating: "easy",
      label: "Easy",
      hint: "later",
      style: "border-[var(--info)]/50 bg-[var(--info)]/15 text-[var(--info)] hover:bg-[var(--info)]/25",
    },
  ];
  return (
    <div className="grid grid-cols-4 gap-2">
      {buttons.map((b) => (
        <button
          key={b.rating}
          onClick={() => onRate(b.rating)}
          className={`rounded-lg border px-3 py-3 text-sm font-medium transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.99] ${b.style}`}
        >
          <div className="font-display">{b.label}</div>
          <div className="text-xs opacity-70">{b.hint}</div>
        </button>
      ))}
    </div>
  );
}

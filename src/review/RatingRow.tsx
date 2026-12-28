// Again / Hard / Good / Easy, below the scrollable card content.

import type { Rating } from "./sm2.ts";
import type { Waits } from "./waits.ts";

type Props = { onRate: (r: Rating) => void; waits: Waits };

export function RatingBar(props: Props) {
  return (
    <div className="pb-thumb -mx-4 shrink-0 border-t border-border bg-bg px-4 pt-3">
      <RatingRow {...props} />
    </div>
  );
}

function RatingRow({ onRate, waits }: Props) {
  const buttons: Array<{
    rating: Rating;
    label: string;
    style: string;
  }> = [
    {
      rating: "again",
      label: "Again",
      style: "border-[var(--warn)]/50 bg-[var(--warn)]/15 text-[var(--warn)] hover:bg-[var(--warn)]/25",
    },
    {
      rating: "hard",
      label: "Hard",
      style: "border-[var(--highlight)]/50 bg-[var(--highlight)]/15 text-[var(--highlight)] hover:bg-[var(--highlight)]/25",
    },
    {
      rating: "good",
      label: "Good",
      style: "border-[var(--accent)]/50 bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)]/25",
    },
    {
      rating: "easy",
      label: "Easy",
      style: "border-[var(--info)]/50 bg-[var(--info)]/15 text-[var(--info)] hover:bg-[var(--info)]/25",
    },
  ];
  return (
    <div className="grid grid-cols-4 gap-2">
      {buttons.map((b) => (
        <button
          key={b.rating}
          onClick={() => onRate(b.rating)}
          className={`min-h-[62px] rounded-lg border px-3 py-3 text-sm font-medium transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 ${b.style}`}
        >
          <div className="font-display">{b.label}</div>
          {waits[b.rating] && <div className="text-xs opacity-(--faded)">{waits[b.rating]}</div>}
        </button>
      ))}
    </div>
  );
}

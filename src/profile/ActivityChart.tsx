// Last-30-days activity: stacked bars, cards (emerald) + sentences
// (sky). Empty days keep a faint baseline tick so gaps are visible.

import { addDays } from "../data/streak.ts";
import type { DayActivity } from "../data/activity.ts";
import { DayChart } from "../ui/DayChart.tsx";
import type { DayReading } from "../ui/DayMarker.tsx";

const DAYS = 30;
const W = 300;
const H = 72;
const TOP = 4;
const BOTTOM = 2;

function shortDate(key: string): string {
  const [, m, d] = key.split("-").map(Number);
  return `${m}/${d}`;
}

export function ActivityChart({
  days,
  today,
}: {
  days: Map<string, DayActivity>;
  today: string;
}) {
  const keys = Array.from({ length: DAYS }, (_, i) => addDays(today, i - (DAYS - 1)));
  const vals = keys.map((k) => days.get(k) ?? null);
  const max = Math.max(1, ...vals.map((v) => (v ? v.cards + v.sentences : 0)));
  const slot = W / DAYS;
  const barW = slot * 0.7;
  const plotH = H - TOP - BOTTOM;
  const baseY = H - BOTTOM;
  const activeDays = vals.filter(Boolean).length;
  const total = vals.reduce((n, v) => n + (v ? v.cards + v.sentences : 0), 0);

  function read(i: number): DayReading {
    const v = vals[i];
    if (!v) return { dots: [], note: "Nothing this day" };
    const { cards, sentences } = v;
    // A story read or a game played marks the day too.
    if (cards + sentences === 0) return { dots: [], note: "Studied, no cards or sentences" };
    const yOf = (n: number) => baseY - (n / max) * plotH;
    return {
      dots: [
        { y: yOf(cards + sentences), amount: sentences, name: sentences === 1 ? "sentence" : "sentences", color: "bg-sky-500" },
        { y: yOf(cards), amount: cards, name: cards === 1 ? "card" : "cards", color: "bg-emerald-500" },
      ],
    };
  }

  return (
    <div className="space-y-1">
      <DayChart
        label="Activity"
        days={keys}
        layout="bars"
        height={H}
        read={read}
        ends={
          <>
            <span>{shortDate(keys[0])}</span>
            <span>Peak {max}</span>
            <span>Today</span>
          </>
        }
      >
        {/* Fixed pixel height; bars stretch to the card width. */}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          width="100%"
          height={H}
          aria-hidden="true"
          className="block"
        >
          {keys.map((k, i) => {
            const v = vals[i];
            const x = i * slot + (slot - barW) / 2;
            if (!v) {
              return <rect key={k} x={x} y={baseY - 1} width={barW} height={1.5} className="fill-border" />;
            }
            const cardsH = (v.cards / max) * plotH;
            const sentH = (v.sentences / max) * plotH;
            // A day with only a story read still shows a minimal bar.
            const minH = v.cards + v.sentences === 0 ? 2 : 0;
            return (
              <g key={k}>
                <rect x={x} y={baseY - cardsH - minH} width={barW} height={cardsH + minH} rx={1} className="fill-emerald-500/70" />
                <rect x={x} y={baseY - cardsH - sentH - minH} width={barW} height={sentH} rx={1} className="fill-sky-500/60" />
              </g>
            );
          })}
        </svg>
      </DayChart>
      <p className="text-xs text-text-muted">
        {activeDays} active {activeDays === 1 ? "day" : "days"} · {total.toLocaleString()} cards + sentences · last 30 days
      </p>
      <ul className="flex gap-4 text-xs text-text-dim">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2 w-2 rounded-sm bg-emerald-500/70" />
          Cards
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2 w-2 rounded-sm bg-sky-500/60" />
          Sentences
        </li>
      </ul>
    </div>
  );
}

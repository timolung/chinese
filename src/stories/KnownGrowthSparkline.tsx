// Growth over time: a line for words learned and one for new words (seen but
// not learned). Under the lower line is its own color, between the two that of
// the upper one, so the colors swap where they cross.

import type { Progress } from "../data/types.ts";
import { DayChart } from "../ui/DayChart.tsx";
import { deriveGrowthPoints, splitAtCrossings } from "./knownGrowth.ts";

const W = 300;
const H = 96;
const TOP = 4;
const BOTTOM = 2;

const SERIES = {
  learned: { label: "Learned", line: "stroke-emerald-500", area: "fill-emerald-500/45", key: "bg-emerald-500/70", dot: "bg-emerald-500" },
  newWords: { label: "New words", line: "stroke-sky-500", area: "fill-sky-500/45", key: "bg-sky-500/70", dot: "bg-sky-500" },
};
type Series = keyof typeof SERIES;
const NAMES: Series[] = ["newWords", "learned"];

const shortDate = (day: string) => day.split("-").slice(1).map(Number).join("/");

export function KnownGrowthSparkline({ progress }: { progress: Progress }) {
  const points = deriveGrowthPoints(progress);
  if (points.length === 0)
    return <p className="text-xs text-text-muted">No words yet. Reviews and stories will fill this in.</p>;

  const last = points[points.length - 1];
  const max = Math.max(...points.map((p) => Math.max(p.learned, p.newWords)));
  const baseY = H - BOTTOM;
  const yOf = (n: number) => baseY - (n / max) * (baseY - TOP);
  const at = (x: number, n: number) =>
    `${((x / (points.length - 1)) * W).toFixed(2)},${yOf(n).toFixed(2)}`;

  return (
    <div className="space-y-1">
      <DayChart
        label="Growth over time"
        days={points.map((p) => p.day)}
        layout="line"
        height={H}
        read={(i) => ({
          dots: NAMES.map((s) => {
            const amount = points[i][s];
            const name = s === "newWords" && amount === 1 ? "new word" : SERIES[s].label.toLowerCase();
            return { y: yOf(amount), amount, name, color: SERIES[s].dot };
          }),
        })}
        ends={
          <>
            <span>{shortDate(points[0].day)}</span>
            <span>Today</span>
          </>
        }
      >
        {/* Fixed pixel height; the lines stretch to the card width. */}
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          width="100%"
          height={H}
          aria-hidden="true"
          className="block"
        >
          {splitAtCrossings(points).map(({ learnedOnTop, points: run }, i) => {
            const [upper, lower]: Series[] = learnedOnTop ? ["learned", "newWords"] : ["newWords", "learned"];
            const along = (s: Series) => run.map((p) => at(p.x, p[s]));
            const ground = [at(run[run.length - 1].x, 0), at(run[0].x, 0)];
            return (
              <g key={i}>
                <polygon points={[...along(lower), ...ground].join(" ")} className={SERIES[lower].area} />
                <polygon
                  points={[...along(upper), ...along(lower).reverse()].join(" ")}
                  className={SERIES[upper].area}
                />
              </g>
            );
          })}
          {NAMES.map((s) => (
            <polyline
              key={s}
              points={points.map((p, x) => at(x, p[s])).join(" ")}
              fill="none"
              strokeWidth="2"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className={SERIES[s].line}
            />
          ))}
        </svg>
      </DayChart>
      <ul className="flex gap-4 text-xs text-text-dim">
        {[...NAMES].reverse().map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <span aria-hidden className={`inline-block h-2 w-2 rounded-sm ${SERIES[s].key}`} />
            {SERIES[s].label}
            <span className="tabular-nums text-text">{last[s].toLocaleString()}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

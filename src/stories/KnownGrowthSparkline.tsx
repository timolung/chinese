// DuChinese-style growth chart: two independent lines, each with
// its own area fill from the baseline up to the line. The two
// series are disjoint by definition — Learned counts status=learned
// rows, New Words counts rows seen but NOT yet learned — so they
// can crisscross and each color's own fill always shows which is
// larger at any month.
//
// Colors: Learned = emerald green, New words = sky blue.
// Visible window is 12 months. Three anchor labels print Learned
// counts so the raw number is legible without a y-axis.

import type { Progress } from "../data/types.ts";
import { deriveGrowthPoints } from "./knownGrowth.ts";

type Props = {
  progress: Progress;
  width?: number;
  height?: number;
  placeholderSlots?: number;
};

function anchorIndices(n: number): number[] {
  if (n <= 0) return [];
  if (n === 1) return [0];
  if (n === 2) return [0, 1];
  const mid = Math.floor((n - 1) / 2);
  return Array.from(new Set([0, mid, n - 1])).sort((a, b) => a - b);
}

export function KnownGrowthSparkline({
  progress,
  width = 240,
  height = 60,
  placeholderSlots = 12,
}: Props) {
  const points = deriveGrowthPoints(progress);
  const last = points[points.length - 1];
  const totalLearned = last ? last.learned : 0;
  const totalNew = last ? last.newWords : 0;
  const slots = Math.max(placeholderSlots, points.length);
  const stepX = slots > 1 ? width / (slots - 1) : width;
  const topPad = 10;
  const bottomPad = 6;
  const plotH = height - topPad - bottomPad;
  const baselineY = height - bottomPad;

  const hint =
    points.length === 0
      ? "Tracking monthly. No reviews yet — reviews will fill this in."
      : `${totalLearned} learned · ${totalNew} new words · monthly`;

  const max = Math.max(1, totalNew, totalLearned);
  const yFor = (n: number) => baselineY - (n / max) * plotH;

  const xy = (i: number, n: number) => ({ x: i * stepX, y: yFor(n) });
  const learnedPts = points.map((p, i) => xy(i, p.learned));
  const newPts = points.map((p, i) => xy(i, p.newWords));

  const asPointStr = (pts: { x: number; y: number }[]) =>
    pts.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");

  // Closed polygon from baseline up to a series line. Each series
  // owns its own area so crosses stay readable (each color's fill
  // reveals which is taller at every x).
  const areaFor = (pts: { x: number; y: number }[]): string | null => {
    if (pts.length < 2) return null;
    const rightX = pts[pts.length - 1].x.toFixed(1);
    return [
      `0,${baselineY.toFixed(1)}`,
      ...pts.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`),
      `${rightX},${baselineY.toFixed(1)}`,
    ].join(" ");
  };
  const learnedArea = areaFor(learnedPts);
  const newArea = areaFor(newPts);
  // Order matters for painter overlap. Draw the SHORTER one second
  // so its color sits on top where it's visible; where the taller
  // one exceeds it, the taller color shows above.
  const learnedOnTop = totalLearned <= totalNew;

  const anchors = anchorIndices(points.length);

  return (
    <div className="space-y-1">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        aria-hidden="true"
        className="block"
      >
        {Array.from({ length: slots }).map((_, i) => (
          <rect
            key={i}
            x={i * stepX - 0.75}
            y={baselineY - 0.75}
            width={1.5}
            height={1.5}
            className="fill-border"
          />
        ))}
        {newArea && !learnedOnTop ? (
          <polygon points={newArea} className="fill-sky-500/40" />
        ) : null}
        {learnedArea ? (
          <polygon points={learnedArea} className="fill-emerald-500/50" />
        ) : null}
        {newArea && learnedOnTop ? (
          <polygon points={newArea} className="fill-sky-500/40" />
        ) : null}
        {points.length >= 2 ? (
          <>
            <polyline
              points={asPointStr(newPts)}
              fill="none"
              strokeWidth="1.5"
              className="stroke-sky-500"
            />
            <polyline
              points={asPointStr(learnedPts)}
              fill="none"
              strokeWidth="1.5"
              className="stroke-emerald-500"
            />
          </>
        ) : null}
        {points.length === 1 ? (
          <>
            <circle
              cx={0}
              cy={yFor(points[0].newWords)}
              r={2.5}
              className="fill-sky-500"
            />
            <circle
              cx={0}
              cy={yFor(points[0].learned)}
              r={3}
              className="fill-emerald-500"
            />
          </>
        ) : null}
        {anchors.map((i) => {
          const p = points[i];
          const learned = xy(i, p.learned);
          const neww = xy(i, p.newWords);
          const labelX = Math.min(width - 6, Math.max(6, learned.x));
          const anchor =
            learned.x <= 4
              ? "start"
              : learned.x >= width - 4
              ? "end"
              : "middle";
          // Keep labels readable when the two lines are close: stack
          // them so the smaller value's label drops below its dot
          // while the larger stays above. Always gives each label a
          // dedicated row.
          const learnedAbove = p.learned >= p.newWords;
          const learnedLabelY = Math.max(8, learned.y - 5);
          const newLabelY = Math.max(8, neww.y - 5);
          const learnedLabelAdjustedY = learnedAbove
            ? learnedLabelY
            : Math.min(baselineY - 1, learned.y + 9);
          const newLabelAdjustedY = learnedAbove
            ? Math.min(baselineY - 1, neww.y + 9)
            : newLabelY;
          return (
            <g key={i}>
              <circle cx={neww.x} cy={neww.y} r={2} className="fill-sky-500" />
              <circle cx={learned.x} cy={learned.y} r={2} className="fill-emerald-500" />
              <text
                x={labelX}
                y={learnedLabelAdjustedY}
                textAnchor={anchor}
                fontSize="8"
                className="fill-emerald-500"
              >
                {p.learned}
              </text>
              <text
                x={labelX}
                y={newLabelAdjustedY}
                textAnchor={anchor}
                fontSize="8"
                className="fill-sky-500"
              >
                {p.newWords}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="text-xs text-text-muted">{hint}</p>
      <ul className="flex gap-4 text-xs text-text-dim">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2 w-2 rounded-sm bg-emerald-500/60" />
          <span>Learned</span>
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2 w-2 rounded-sm bg-sky-500/60" />
          <span>New words</span>
        </li>
      </ul>
    </div>
  );
}

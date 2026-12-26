// A picked day on a chart: a line down to the date, a dot on each series, and
// a white line from each dot to its amount. HTML over the chart's SVG, as that
// is stretched to the card and would turn dots into ovals.

import { centerOf, spreadLabels, type DayLayout } from "./chartDay.ts";

export type DayDot = { y: number; amount: number; name: string; color: string };
// `note` is for a day with no amounts to show.
export type DayReading = { dots: DayDot[]; note?: string };

const LEAD = 28; // px from dot to amount, so a fingertip does not cover it
const LABEL = 18; // px, height of an amount

export function DayMarker({
  index,
  count,
  layout,
  height,
  reading: { dots, note },
  date,
}: {
  index: number;
  count: number;
  layout: DayLayout;
  height: number;
  reading: DayReading;
  date: string;
}) {
  const at = centerOf(index, count, layout);
  const x = `${at * 100}%`;
  const toRight = at < 0.5;
  const beside = (px: number) =>
    toRight ? { left: `calc(${x} + ${px}px)` } : { right: `calc(${100 - at * 100}% + ${px}px)` };
  const labelYs = spreadLabels(dots.map((d) => d.y), LABEL, height);
  const dateWidth = date.length > 12 ? 7.5 : 5.5; // rem; with a year or without

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 transition-opacity duration-150 motion-reduce:transition-none starting:opacity-0"
      style={{ height }}
    >
      {layout === "bars" ? (
        <div className="absolute inset-y-0 left-0 bg-surface/60" style={{ width: `${(index / count) * 100}%` }} />
      ) : null}
      <div
        className="absolute inset-y-0 right-0 bg-surface/60"
        style={{ left: layout === "bars" ? `${((index + 1) / count) * 100}%` : x }}
      />
      <div className="absolute top-0 w-px -translate-x-1/2 bg-text/35" style={{ left: x, height: height + 4 }} />
      <svg
        width={LEAD}
        height={height}
        className="absolute top-0 overflow-visible"
        style={{ left: x, transform: toRight ? undefined : "translateX(-100%) scaleX(-1)" }}
      >
        {dots.map((d, i) => (
          <path
            key={d.name}
            d={`M0,${d.y} H9 L${LEAD - 9},${labelYs[i]} H${LEAD}`}
            fill="none"
            strokeLinejoin="round"
            className="stroke-text"
          />
        ))}
      </svg>
      {dots.map((d) => (
        <span
          key={d.name}
          className={`absolute h-[9px] w-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-text ${d.color}`}
          style={{ left: x, top: d.y }}
        />
      ))}
      {dots.map((d, i) => (
        <span
          key={d.name}
          className="absolute -translate-y-1/2 whitespace-nowrap rounded bg-surface/80 px-1 text-xs leading-[18px] text-text-muted"
          style={{ top: labelYs[i], ...beside(LEAD) }}
        >
          <span className="font-semibold tabular-nums text-text">{d.amount.toLocaleString()}</span> {d.name}
        </span>
      ))}
      {note ? (
        <span
          className="absolute top-1/2 -translate-y-1/2 rounded bg-surface/80 px-1 text-xs leading-tight text-text-muted"
          style={beside(8)}
        >
          {note}
        </span>
      ) : null}
      <span
        className="absolute -translate-x-1/2 whitespace-nowrap rounded-full bg-surface-raised text-center text-[11px] leading-[18px] text-text"
        style={{
          top: height + 3,
          width: `${dateWidth}rem`,
          left: `clamp(${dateWidth / 2}rem, ${x}, 100% - ${dateWidth / 2}rem)`,
        }}
      >
        {date}
      </span>
    </div>
  );
}

// A chart by day on which one day can be picked to read its amounts. The chart
// itself is `children`: picking only draws the marker again, not the chart.

import type { ReactNode } from "react";
import { dayLabel, type DayLayout } from "./chartDay.ts";
import { DayMarker, type DayReading } from "./DayMarker.tsx";
import { useClaimDrags } from "./useClaimDrags.ts";
import { useDayPick } from "./useDayPick.ts";

export function DayChart({
  label,
  days,
  layout,
  height,
  read,
  ends,
  children,
}: {
  label: string;
  days: string[]; // the last one is today
  layout: DayLayout;
  height: number; // px, of the chart
  read: (index: number) => DayReading;
  ends: ReactNode; // the small labels under the chart; the date takes their place
  children: ReactNode;
}) {
  const { ref, index, handlers } = useDayPick(days, layout);
  useClaimDrags(ref);
  const last = days.length - 1;
  const isPicked = index >= 0;
  const shown = isPicked ? index : last;
  const reading = read(shown);
  const amounts = reading.note ?? reading.dots.map((d) => `${d.amount.toLocaleString()} ${d.name}`).join(", ");

  return (
    <div
      ref={ref}
      // Its own layer, so iPhones know its touch-action from the start.
      {...handlers}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={shown}
      aria-valuetext={`${dayLabel(days[shown], days[last], "long")}: ${amounts}`}
      className="relative cursor-crosshair will-change-transform touch-pan-y touch-pinch-zoom select-none rounded-sm [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus:outline-none focus-visible:ring-1 focus-visible:ring-accent-border"
    >
      {children}
      <div
        className={`mt-1 flex justify-between text-[10px] text-text-dim transition-opacity duration-150 motion-reduce:transition-none ${isPicked ? "opacity-0" : ""}`}
      >
        {ends}
      </div>
      {isPicked ? (
        <DayMarker
          index={index}
          count={days.length}
          layout={layout}
          height={height}
          reading={reading}
          date={dayLabel(days[index], days[last])}
        />
      ) : null}
    </div>
  );
}

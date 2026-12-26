// Where the days of a chart lie, and where a picked day's amounts go. Pure.

// A line has a point at both edges; bars each fill an equal slot.
export type DayLayout = "line" | "bars";

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

// The day `part` of the way along the chart. A finger can be outside of 0 to 1.
export function dayAt(part: number, count: number, layout: DayLayout): number {
  const i = layout === "line" ? Math.round(part * (count - 1)) : Math.floor(part * count);
  return clamp(i, 0, count - 1);
}

export function centerOf(i: number, count: number, layout: DayLayout): number {
  return layout === "line" ? i / (count - 1) : (i + 0.5) / count;
}

// Heights for the labels of dots at `ys`: next to their dot if there is room,
// otherwise moved so they are `gap` apart and inside the chart.
export function spreadLabels(ys: number[], gap: number, height: number): number[] {
  const downwards = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b]);
  const out = [...ys];
  let min = gap / 2;
  for (const i of downwards) {
    out[i] = Math.max(out[i], min);
    min = out[i] + gap;
  }
  let max = height - gap / 2;
  for (const i of downwards.reverse()) {
    out[i] = Math.min(out[i], max);
    max = out[i] - gap;
  }
  return out;
}

// "Sun, Dec 20", or "Sunday, December 20" to be read out. Another year is named.
export function dayLabel(day: string, today: string, length: "short" | "long" = "short"): string {
  return new Date(`${day}T12:00`).toLocaleDateString("en-US", {
    weekday: length,
    month: length,
    day: "numeric",
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  });
}

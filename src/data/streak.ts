// Pure streak math over local calendar-day keys ("YYYY-MM-DD").

export function localDateKey(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

// Shift a date key by whole days (local calendar, DST-safe via noon).
export function addDays(key: string, delta: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d, 12);
  dt.setDate(dt.getDate() + delta);
  return localDateKey(dt);
}

// current: consecutive active days ending today, or ending yesterday
// when today has no activity yet. longest: longest consecutive run.
export function computeStreaks(
  activeDates: Iterable<string>,
  today: string,
): { current: number; longest: number } {
  const active = new Set(activeDates);
  let cursor = active.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (active.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  let longest = 0;
  for (const d of active) {
    if (active.has(addDays(d, -1))) continue; // not a run start
    let len = 0;
    let c = d;
    while (active.has(c)) {
      len++;
      c = addDays(c, 1);
    }
    longest = Math.max(longest, len);
  }
  return { current, longest };
}

// The `data` column of a progress row: JSON for whatever doesn't fit the
// fixed columns (an unfinished lesson, your place in a story). A sheet
// without the column still works; its data just stays on the device.

import { normalizeProgressRow } from "./normalizeProgressRow.ts";
import type { ProgressRow } from "./types.ts";
import { getProgress, updateProgress } from "./useProgress.ts";

export function readData<T extends object>(row: ProgressRow | null | undefined): T | null {
  if (!row?.data) return null;
  try {
    const v: unknown = JSON.parse(row.data);
    return v && typeof v === "object" ? (v as T) : null;
  } catch {
    return null;
  }
}

// null clears it. Written as "": the backend keeps the old value of a field
// that isn't sent.
const withData = (prev: ProgressRow | null, id: string, data: object | null) => ({
  ...(prev ?? normalizeProgressRow({ id })),
  data: data ? JSON.stringify(data) : "",
});

// Skipped if a sync brings in newer data than this was based on.
export function writeData(id: string, data: object | null): void {
  const basedOn = getProgress(id)?.data ?? "";
  updateProgress(id, (prev) =>
    prev && (prev.data ?? "") !== basedOn ? prev : withData(prev, id, data),
  );
}

// Change part of it, keeping the rest of whatever is there.
export function changeData<T extends object>(
  id: string,
  change: (data: T | null) => T,
): void {
  updateProgress(id, (prev) => withData(prev, id, change(readData<T>(prev))));
}

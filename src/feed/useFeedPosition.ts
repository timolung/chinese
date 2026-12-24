import { useCallback, useState } from "react";

// Persists the video the feed was left on, so coming back resumes there,
// also after a refresh has added or removed others. If that video is gone,
// the feed starts from the top.
//
// All localStorage access is wrapped in try/catch: a corrupted or
// quota-exceeded store never breaks the feed.

const KEY = "feed.position.v2";

function initial(ids: readonly string[]): number {
  try {
    return Math.max(0, ids.indexOf(localStorage.getItem(KEY) ?? ""));
  } catch {
    return 0;
  }
}

export function useFeedPosition(ids: readonly string[]): {
  initialIdx: number;
  savePosition: (idx: number) => void;
} {
  // Lazy useState initializer runs synchronously on first render, so
  // the value is correct before the IntersectionObserver can clobber it.
  const [initialIdx] = useState(() => initial(ids));

  const savePosition = useCallback(
    (idx: number) => {
      const id = ids[idx];
      if (!id) return;
      try {
        localStorage.setItem(KEY, id);
      } catch {
        // quota, private mode: not saved
      }
    },
    [ids],
  );

  return { initialIdx, savePosition };
}

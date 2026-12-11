// Tracks which video entry ids (feed or library) the user has
// starred. localStorage-only; shared between the /feed star button
// and the /video gallery that renders starred entries.
//
// Separate from vocab/progress stars — those are per-word.

import { useCallback, useEffect, useState } from "react";

const KEY = "feed.starred.v1";

function read(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((x): x is string => typeof x === "string"));
  } catch {
    return new Set();
  }
}

function write(set: Set<string>) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...set]));
  } catch {
    // quota / private mode — ignore
  }
}

// Module-level singleton so all hook consumers see the same set.
let shared: Set<string> | null = null;
const subs = new Set<() => void>();
function notify() {
  for (const s of subs) s();
}

export function useStarredVideos() {
  const [, forceRender] = useState(0);

  useEffect(() => {
    if (shared === null) shared = read();
    const sub = () => forceRender((n) => n + 1);
    subs.add(sub);
    return () => {
      subs.delete(sub);
    };
  }, []);

  const starred = shared ?? read();

  const toggle = useCallback((videoId: string) => {
    if (shared === null) shared = read();
    if (shared.has(videoId)) shared.delete(videoId);
    else shared.add(videoId);
    write(shared);
    notify();
  }, []);

  const has = useCallback(
    (videoId: string) => (shared ?? read()).has(videoId),
    [],
  );

  return { starred, toggle, has };
}

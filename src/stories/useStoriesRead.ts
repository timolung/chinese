// localStorage-backed "has the owner opened this story at least once"
// marker. Same singleton pattern as useStarredVideos: one Set shared
// across subscribers, writes wake all mounted components.

import { useEffect, useState } from "react";

const KEY = "stories.read.v1";
let state: Map<string, number> | null = null;
const subs = new Set<() => void>();

function load(): Map<string, number> {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return new Map();
    const obj = JSON.parse(raw) as Record<string, number>;
    return new Map(Object.entries(obj));
  } catch {
    return new Map();
  }
}

function save(m: Map<string, number>) {
  try {
    const obj: Record<string, number> = {};
    for (const [k, v] of m) obj[k] = v;
    localStorage.setItem(KEY, JSON.stringify(obj));
  } catch {
    /* ignore */
  }
}

function notify() {
  for (const s of subs) s();
}

function ensure(): Map<string, number> {
  if (state === null) state = load();
  return state;
}

export function useStoriesRead() {
  const [, bump] = useState(0);
  useEffect(() => {
    const n = () => bump((x) => x + 1);
    subs.add(n);
    return () => void subs.delete(n);
  }, []);
  const read = ensure();
  return {
    read,
    has: (id: string) => read.has(id),
    markRead: (id: string) => {
      const m = ensure();
      if (m.has(id)) return;
      m.set(id, Date.now());
      save(m);
      notify();
    },
  };
}

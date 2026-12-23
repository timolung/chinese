// localStorage-backed "has the owner opened this story at least once"
// marker. Same singleton pattern as useStarredVideos: one Set shared
// across subscribers, writes wake all mounted components.
//
// Read-state also round-trips through the shared Apps Script progress
// backend using a "story:<id>" namespace. starred=true marks it as
// read. Vocab rows and story rows share the same table; the prefix
// prevents id collision. On reconcile, any synced story rows hydrate
// into the local Map so the Stories gallery dims correctly on a
// different device.

import { useEffect, useState } from "react";
import { updateProgress, useProgress } from "../data/useProgress.ts";
import { recordActivity } from "../data/activity.ts";
import type { ProgressRow } from "../data/types.ts";

const KEY = "stories.read.v1";
const STORY_ID_PREFIX = "story:";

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

function makeReadRow(storyId: string): ProgressRow {
  const now = new Date().toISOString();
  return {
    id: STORY_ID_PREFIX + storyId,
    starred: true,
    status: "new",
    ease: 2.5,
    interval_days: 0,
    reps: 0,
    due: now,
    last_reviewed: "",
    review_count: 0,
    correct_count: 0,
    updated_at: now,
  };
}

function makeUnreadRow(
  storyId: string,
  prev: ProgressRow | null,
): ProgressRow {
  const now = new Date().toISOString();
  return {
    id: STORY_ID_PREFIX + storyId,
    starred: false,
    status: "new",
    ease: 2.5,
    interval_days: 0,
    reps: 0,
    due: now,
    last_reviewed: prev?.last_reviewed ?? "",
    review_count: prev?.review_count ?? 0,
    correct_count: prev?.correct_count ?? 0,
    updated_at: now,
  };
}

export function useStoriesRead() {
  const [, bump] = useState(0);
  const { data: progress } = useProgress();

  useEffect(() => {
    const n = () => bump((x) => x + 1);
    subs.add(n);
    return () => void subs.delete(n);
  }, []);

  // Hydrate from the synced progress snapshot: any "story:<id>" row
  // with starred=true means we read this story on some device.
  useEffect(() => {
    const m = ensure();
    let changed = false;
    for (const [id, row] of Object.entries(progress)) {
      if (!id.startsWith(STORY_ID_PREFIX)) continue;
      if (!row.starred) continue;
      const storyId = id.slice(STORY_ID_PREFIX.length);
      if (m.has(storyId)) continue;
      const ts = row.updated_at ? Date.parse(row.updated_at) : Date.now();
      m.set(storyId, Number.isFinite(ts) ? ts : Date.now());
      changed = true;
    }
    if (changed) {
      save(m);
      notify();
    }
  }, [progress]);

  const read = ensure();
  return {
    read,
    has: (id: string) => read.has(id),
    markRead: (id: string) => {
      const m = ensure();
      if (m.has(id)) return;
      m.set(id, Date.now());
      save(m);
      // Mirror to the sync backend so other devices pick it up.
      updateProgress(STORY_ID_PREFIX + id, () => makeReadRow(id));
      recordActivity("story");
      notify();
    },
    markUnread: (id: string) => {
      const m = ensure();
      if (!m.has(id)) return;
      m.delete(id);
      save(m);
      // Flip starred=false on the sync backend; hydration only treats
      // starred=true rows as read, so this round-trips to "unread".
      updateProgress(STORY_ID_PREFIX + id, (prev) => makeUnreadRow(id, prev));
      notify();
    },
  };
}

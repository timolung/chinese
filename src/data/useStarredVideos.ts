// Saved (starred) feed/library videos.
//
// Source of truth is the synced progress table, as "video:<id>" rows
// (starred=true/false), the same namespacing trick stories use for
// read state. That makes saves cross-device and lets the feed-refresh
// GitHub Action read them so saved videos are never pruned.
//
// localStorage ("feed.starred.v1") is kept as a fallback for ids with no
// synced row yet (e.g. saved before this sync existed, or no backend);
// those are migrated into rows once per session.

import { useEffect, useState } from "react";
import { updateProgress, useProgress } from "./useProgress.ts";
import type { ProgressRow } from "./types.ts";

const KEY = "feed.starred.v1";
export const VIDEO_ID_PREFIX = "video:";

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

function makeRow(videoId: string, starred: boolean, prev: ProgressRow | null): ProgressRow {
  const now = new Date().toISOString();
  return {
    id: VIDEO_ID_PREFIX + videoId,
    starred,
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

// Module-level singleton so all hook consumers see the same local set.
let local: Set<string> | null = null;
let migrated = false;
const subs = new Set<() => void>();
function notify() {
  for (const s of subs) s();
}
function ensure(): Set<string> {
  if (local === null) local = read();
  return local;
}

export function useStarredVideos() {
  const [, forceRender] = useState(0);
  const { data: progress } = useProgress();

  useEffect(() => {
    const sub = () => forceRender((n) => n + 1);
    subs.add(sub);
    return () => {
      subs.delete(sub);
    };
  }, []);

  // One-time migration: local-only saves get a synced row.
  useEffect(() => {
    if (migrated) return;
    migrated = true;
    for (const id of ensure()) {
      if (!progress[VIDEO_ID_PREFIX + id]) {
        updateProgress(VIDEO_ID_PREFIX + id, (prev) => makeRow(id, true, prev));
      }
    }
  }, [progress]);

  // Synced row wins; local set only covers ids without a row.
  // Recomputed each render (cheap): the progress cache may be mutated in
  // place, so memoising on its identity could go stale.
  const starred = new Set<string>();
  for (const id of ensure())
    if (!progress[VIDEO_ID_PREFIX + id]) starred.add(id);
  for (const [key, row] of Object.entries(progress))
    if (key.startsWith(VIDEO_ID_PREFIX) && row.starred)
      starred.add(key.slice(VIDEO_ID_PREFIX.length));

  const has = (videoId: string) => starred.has(videoId);

  const toggle = (videoId: string) => {
    const next = !starred.has(videoId);
    const set = ensure();
    if (next) set.add(videoId);
    else set.delete(videoId);
    write(set);
    updateProgress(VIDEO_ID_PREFIX + videoId, (prev) => makeRow(videoId, next, prev));
    notify();
  };

  return { starred, toggle, has };
}

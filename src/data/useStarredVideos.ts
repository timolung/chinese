// Saved (starred) feed/library videos.
//
// Source of truth is the synced progress table, as "video:<id>" rows
// (starred=true/false), the same namespacing trick stories use for
// read state. That makes saves cross-device and lets the feed-refresh
// GitHub Action read them so saved videos are never pruned.

import { useMemo } from "react";
import { updateProgress, useProgress } from "./useProgress.ts";
import type { ProgressRow } from "./types.ts";

export const VIDEO_ID_PREFIX = "video:";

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

export function useStarredVideos() {
  const { data: progress } = useProgress();
  const starred = useMemo(() => {
    const ids = new Set<string>();
    for (const [key, row] of Object.entries(progress))
      if (key.startsWith(VIDEO_ID_PREFIX) && row.starred)
        ids.add(key.slice(VIDEO_ID_PREFIX.length));
    return ids;
  }, [progress]);

  const toggle = (videoId: string) =>
    updateProgress(VIDEO_ID_PREFIX + videoId, (prev) =>
      makeRow(videoId, !starred.has(videoId), prev),
    );

  return { starred, toggle, has: (videoId: string) => starred.has(videoId) };
}

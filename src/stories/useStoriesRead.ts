// Which stories have been read: "story:<id>" rows in the synced progress,
// starred = read. A row outlives being marked unread, so its presence means
// the story was read at least once.

import { useMemo } from "react";
import { updateProgress, useProgress } from "../data/useProgress.ts";
import { recordActivity } from "../data/activity.ts";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";

const STORY_ID_PREFIX = "story:";

function setRead(storyId: string, read: boolean) {
  const id = STORY_ID_PREFIX + storyId;
  updateProgress(id, (prev) => ({
    ...(prev ?? normalizeProgressRow({ id })),
    starred: read,
  }));
}

// For where the story is known to be read. Each useStoriesRead goes through all progress, too slow to
// do in every card of a list.
export const markStoryUnread = (storyId: string) => setRead(storyId, false);

export function useStoriesRead() {
  const { data: progress } = useProgress();
  const read = useMemo(() => {
    const ids = new Set<string>();
    for (const row of Object.values(progress))
      if (row.starred && row.id.startsWith(STORY_ID_PREFIX))
        ids.add(row.id.slice(STORY_ID_PREFIX.length));
    return ids;
  }, [progress]);

  return {
    read,
    has: (id: string) => read.has(id),
    markRead: (id: string) => {
      if (read.has(id)) return;
      setRead(id, true);
      recordActivity("story");
    },
    markUnread: (id: string) => {
      if (read.has(id)) setRead(id, false);
    },
  };
}

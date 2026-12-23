// One story's text, from data/stories/<id>.json. "failed" is usually a tab
// left open across a deploy: its file names no longer exist, so only
// reloading the page helps.

import { useEffect, useState } from "react";
import type { Story } from "./types.ts";

const loaders = import.meta.glob<Story>("../../data/stories/*.json", {
  import: "default",
});

export type StoryStatus = "loading" | "ready" | "missing" | "failed";

export function useStory(id: string | undefined): {
  story: Story | null;
  status: StoryStatus;
} {
  const [story, setStory] = useState<Story | null>(null);
  const [status, setStatus] = useState<StoryStatus>("loading");

  useEffect(() => {
    let cancelled = false;
    setStory(null);
    const load = loaders[`../../data/stories/${id}.json`];
    if (!load) {
      setStatus("missing");
      return;
    }
    setStatus("loading");
    load().then(
      (s) => {
        if (cancelled) return;
        setStory(s);
        setStatus("ready");
      },
      () => !cancelled && setStatus("failed"),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  return { story, status };
}

// A story's English, { [paragraph]: English }, from data/story-english/<id>.json.
// Empty while loading, and for stories that have none yet.

import { useEffect, useState } from "react";

type English = Record<string, string>;

const loaders = import.meta.glob<English>("../../data/story-english/*.json", {
  import: "default",
});
const NONE: English = {};

export function useStoryEnglish(id: string | undefined): English {
  const [loaded, setLoaded] = useState<{ id: string; english: English } | null>(null);
  useEffect(() => {
    const load = id && loaders[`../../data/story-english/${id}.json`];
    if (!load) return;
    let cancelled = false;
    load().then(
      (english) => !cancelled && setLoaded({ id, english }),
      () => {}, // the story can be read without it
    );
    return () => {
      cancelled = true;
    };
  }, [id]);
  return loaded && loaded.id === id ? loaded.english : NONE;
}

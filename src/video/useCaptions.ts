import { useEffect, useState } from "react";
import type { Captions } from "./types.ts";

// Vite's import.meta.glob with { import: "default" } gives each entry
// a loader function that returns the parsed JSON. Code-split so we only
// fetch the one we need, not all captions on page load.
const loaders = import.meta.glob<Captions>("../../data/captions/*.json", {
  import: "default",
});

function keyFor(videoId: string) {
  return `../../data/captions/${videoId}.json`;
}

export function useCaptions(videoId: string | undefined) {
  const [captions, setCaptions] = useState<Captions | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;
    setCaptions(null);
    setError(null);
    const load = loaders[keyFor(videoId)];
    if (!load) {
      setError(new Error(`No captions for ${videoId}`));
      return;
    }
    load()
      .then((data) => {
        if (!cancelled) setCaptions(data);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e);
      });
    return () => {
      cancelled = true;
    };
  }, [videoId]);

  return { captions, error };
}

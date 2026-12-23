import { useEffect, useState } from "react";
import { wordId } from "../data/useVocab.ts";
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

// Saved captions can name a repeated word by any of its ids.
function withWordIds(captions: Captions): Captions {
  return {
    ...captions,
    cues: captions.cues.map((cue) => ({
      ...cue,
      tokens: cue.tokens.map((t) =>
        t.vocab_id ? { ...t, vocab_id: wordId(t.vocab_id) } : t,
      ),
    })),
  };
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
        if (!cancelled) setCaptions(withWordIds(data));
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

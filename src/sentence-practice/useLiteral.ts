// Word-by-word literal glosses per sentence (data/sentence-literal.json,
// built by scripts/build-sentence-literal.mjs). Fetched lazily once.
// Returns one gloss per sentence.tok entry ("" for none), or null.

import { useEffect, useState } from "react";
import literalUrl from "../../data/sentence-literal.json?url";

type LiteralMap = Record<string, string[]>;

let ready: LiteralMap | null = null;
let loading: Promise<LiteralMap> | null = null;

function load(): Promise<LiteralMap> {
  loading ??= fetch(literalUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`literal fetch failed: ${r.status}`);
      return r.json() as Promise<LiteralMap>;
    })
    .then((m) => (ready = m))
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}

export function useLiteral(sentenceId: string): string[] | null {
  const [map, setMap] = useState(ready);
  useEffect(() => {
    if (!map) load().then(setMap, () => {});
  }, [map]);
  return map?.[sentenceId] ?? null;
}

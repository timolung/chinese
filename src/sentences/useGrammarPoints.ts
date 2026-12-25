// All grammar points: HSK 1-2 come tagged in the sentence corpus
// (data/grammar-points.json); HSK 3 and up have a note and a list of
// sentence ids (data/grammar-notes.json, fetched once on first use).

import { useEffect, useState } from "react";
import taggedJson from "../../data/grammar-points.json";
import notesUrl from "../../data/grammar-notes.json?url";
import type { Corpus } from "./corpusStore.ts";
import type { GrammarPoint, Sentence } from "./types.ts";

export type GrammarEntry = Omit<GrammarPoint, "count"> & {
  note?: string;
  sentences?: string[];
};

const tagged: GrammarEntry[] = taggedJson;
let all: GrammarEntry[] | null = null;
let inflight: Promise<void> | null = null;

async function load(): Promise<void> {
  const notes = (await (await fetch(notesUrl)).json()) as GrammarEntry[];
  all = [...tagged, ...notes];
}

// null until loaded.
export function useGrammarPoints(): GrammarEntry[] | null {
  const [, bump] = useState(0);
  useEffect(() => {
    if (all) return;
    let live = true;
    inflight ??= load().catch(() => {
      inflight = null; // allow a retry on next mount
    });
    void inflight.then(() => live && bump((n) => n + 1));
    return () => {
      live = false;
    };
  }, []);
  return all;
}

export function grammarSentences(point: GrammarEntry, corpus: Corpus): Sentence[] {
  if (!point.sentences) return corpus.byGrammar.get(point.id) ?? [];
  return point.sentences.flatMap((id) => corpus.byId.get(id) ?? []);
}

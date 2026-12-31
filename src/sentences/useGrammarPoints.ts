// All grammar points: HSK 1-2 come tagged in the sentence corpus
// (data/grammar-points.json), their notes in data/grammar-basics.json; HSK 3 and up have a note and a list of
// sentence ids (data/grammar-notes.json, fetched once on first use).

import { useEffect, useState } from "react";
import taggedJson from "../../data/grammar-points.json";
import basicsUrl from "../../data/grammar-basics.json?url";
import notesUrl from "../../data/grammar-notes.json?url";
import type { Corpus } from "./corpusStore.ts";
import type { GrammarPoint, Sentence } from "./types.ts";

export type GrammarEntry = Omit<GrammarPoint, "count"> & {
  note?: string;
  sentences?: string[];
  words?: string[]; // what it is about, where its name doesn't list them all
};

const tagged: GrammarEntry[] = taggedJson;
let all: GrammarEntry[] | null = null;
let inflight: Promise<void> | null = null;

async function load(): Promise<void> {
  const get = async (url: string) => (await fetch(url)).json();
  const [basics, notes] = await Promise.all([
    get(basicsUrl) as Promise<Pick<GrammarEntry, "id" | "note" | "words">[]>,
    get(notesUrl) as Promise<GrammarEntry[]>,
  ]);
  const basic = new Map(basics.map((b) => [b.id, b]));
  all = [...tagged, ...notes].map((p) => ({ ...p, ...basic.get(p.id) }));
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

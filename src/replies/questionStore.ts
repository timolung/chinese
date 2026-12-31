// Questions for the app's own sentences, so those can be built as a reply. Fetched once, when first
// needed; until then there are none.

import { useSyncExternalStore } from "react";
import url from "../../data/reply-questions.json?url";
import type { Sentence } from "../sentences/types.ts";

export type ReplyQuestion = { for: string; q: Sentence; decoys: string[] };
export type Questions = Map<string, ReplyQuestion>; // by the id of the reply

export const byReply = (questions: ReplyQuestion[]): Questions => new Map(questions.map((r) => [r.for, r]));

let ready: Questions | null = null;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();

function load(): void {
  loading ??= fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`reply questions fetch failed: ${r.status}`);
      return r.json() as Promise<{ questions: ReplyQuestion[] }>;
    })
    .then(({ questions }) => {
      ready = byReply(questions);
      for (const fn of subs) fn();
    })
    .catch(() => {
      loading = null; // tried again next time
    });
}

function subscribe(fn: () => void): () => void {
  subs.add(fn);
  load();
  return () => void subs.delete(fn);
}

export const useQuestions = (): Questions | null => useSyncExternalStore(subscribe, () => ready);

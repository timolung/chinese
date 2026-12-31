// Every pair there is: those in replies.json, and the app's sentences with a question. Null until loaded.

import { useMemo } from "react";
import { useSentenceCorpus } from "../sentences/useSentenceCorpus.ts";
import { useQuestions } from "./questionStore.ts";
import { REPLIES, type Reply } from "./replies.ts";

export function useReplies(): Reply[] | null {
  const corpus = useSentenceCorpus();
  const questions = useQuestions();
  return useMemo(() => {
    if (!corpus || !questions) return null;
    const more = [...questions.values()].flatMap(({ for: id, q, decoys }) => {
      const a = corpus.byId.get(id);
      return a ? [{ q, a, decoys }] : [];
    });
    return [...REPLIES, ...more];
  }, [corpus, questions]);
}

import { useMemo } from "react";
import raw from "../../data/lookalikes.json";
import { useCharBreakdown } from "../breakdown-drilldown/useCharBreakdown.ts";
import { useCharGloss } from "../breakdown-drilldown/useCharGloss.ts";
import { useCharReadings } from "../breakdown-drilldown/useCharReadings.ts";
import type { Vocab } from "../data/types.ts";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import type { AnswerIn } from "../games/answerIn.tsx";
import { toMeaning, type Meaning } from "../games/meaning.ts";
import type { Deck, Lookalikes } from "./round.ts";

const lookalikes = raw as Lookalikes;

// null while the character meanings are loading.
export function useDeck(words: Vocab[], answerIn: AnswerIn): Deck | null {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const meaning = useCharMeaning();
  return useMemo(() => {
    const deck = { words, vocab, progress, lookalikes };
    if (answerIn === "chinese") return deck;
    return meaning && { ...deck, meaning };
  }, [words, vocab, progress, meaning, answerIn]);
}

function useCharMeaning() {
  const { lookup } = useCharBreakdown();
  const loaded = [useCharGloss(), useCharReadings()].every((d) => d !== null);
  return useMemo(() => {
    if (!loaded) return null;
    const cache = new Map<string, Meaning | null>();
    return (char: string): Meaning | null => {
      if (!cache.has(char)) {
        const info = lookup(char, char);
        const m = info && toMeaning(info.vocab?.english ?? [info.gloss, ...(info.more ?? [])], char);
        const usable = m && m.label && m.label.length <= 60 && !/\p{Script=Han}/u.test(m.label);
        cache.set(char, usable ? m : null);
      }
      return cache.get(char)!;
    };
  }, [loaded, lookup]);
}

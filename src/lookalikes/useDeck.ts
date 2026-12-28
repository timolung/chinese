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
  const gloss = useCharGloss();
  const meaning = useCharMeaning();
  return useMemo(() => {
    if (!gloss) return null;
    const deck = { words, vocab, progress, lookalikes, gloss };
    if (answerIn === "chinese") return deck;
    return meaning && { ...deck, meaning };
  }, [words, vocab, progress, gloss, meaning, answerIn]);
}

function useCharMeaning() {
  const { lookup } = useCharBreakdown();
  const readings = useCharReadings();
  return useMemo(() => {
    if (!readings) return null;
    const cache = new Map<string, Meaning | null>();
    return (char: string, word = char): Meaning | null => {
      const key = readings[char] ? char + word : char;
      if (!cache.has(key)) {
        const info = lookup(char, word);
        // A different reading (会 in 会计) has its own meanings.
        const usual = info?.readIn ? undefined : info?.vocab?.english;
        const m = info && toMeaning(usual ?? [info.gloss, ...(info.more ?? [])], info.readIn ? "" : char);
        const usable = m && m.label && m.label.length <= 60 && !/\p{Script=Han}/u.test(m.label);
        cache.set(key, usable ? m : null);
      }
      return cache.get(key)!;
    };
  }, [lookup, readings]);
}

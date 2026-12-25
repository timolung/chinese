// Character-level breakdown lookup: given a single glyph, find the
// vocab row whose simplified form is exactly that glyph and return
// its enrichment breakdown + pinyin + gloss. Backed by the shared
// `useVocab` + `useEnrichment` hooks. Characters that aren't HSK words
// on their own (意, 思) fall back to CC-CEDICT pinyin + glosses and
// char-breakdowns.json (vocab: null). A character the tapped word reads
// differently (行 in 银行) gets that reading and meaning instead of its
// usual one.

import { useMemo } from "react";
import type { Breakdown, Vocab } from "../data/types.ts";
import { useVocab } from "../data/useVocab.ts";
import { useEnrichment } from "../data/useEnrichment.ts";
import { readingsIn, type OtherReading } from "./readings.ts";
import { useCharGloss } from "./useCharGloss.ts";
import { useCharParts } from "./useCharParts.ts";
import { useCharReadings } from "./useCharReadings.ts";

export type CharLookup = {
  vocab: Vocab | null; // null = not an HSK word on its own
  breakdown: Breakdown | null;
  pinyin: string;
  gloss: string;
  // Extra senses (CEDICT only).
  more?: string[];
  // Set when the tapped word doesn't use the character's usual reading.
  readIn?: string;
  others: OtherReading[];
};

export function useCharBreakdown(): {
  lookup: (glyph: string, word: string) => CharLookup | null;
} {
  const vocab = useVocab();
  const { data: enrichment } = useEnrichment();
  const charGloss = useCharGloss();
  const charParts = useCharParts();
  const charReadings = useCharReadings();

  const byGlyph = useMemo(() => {
    const m = new Map<string, Vocab>();
    for (const v of vocab) {
      if (v.simplified.length === 1 && !m.has(v.simplified)) {
        m.set(v.simplified, v);
      }
    }
    return m;
  }, [vocab]);

  return useMemo(() => {
    const usual = (glyph: string): CharLookup | null => {
      if (glyph.length !== 1) return null;
      const v = byGlyph.get(glyph);
      if (!v) {
        const g = charGloss?.[glyph];
        if (!g) return null;
        return {
          vocab: null,
          breakdown: charParts?.[glyph] ?? null,
          pinyin: g.pinyin,
          gloss: g.english[0] ?? "",
          more: g.english.slice(1),
          others: [],
        };
      }
      const entry = enrichment[v.id] ?? null;
      return {
        vocab: v,
        breakdown: entry?.breakdown ?? null,
        pinyin: v.pinyin,
        gloss: v.english[0] ?? "",
        others: [],
      };
    };

    return {
      lookup: (glyph, word) => {
        const base = usual(glyph);
        if (!base) return null;
        const { here, others } = readingsIn(
          charReadings?.[glyph],
          word,
          base.vocab !== null,
        );
        if (!here) return { ...base, others };
        if (here.english.length === 0) {
          // 便 pián means nothing alone; only the whole word 便宜 does.
          const meaning = vocab.find((v) => v.simplified === word)?.english[0];
          const gloss = `no meaning on its own, only as part of ${word}${meaning ? ` (${meaning})` : ""}`;
          return { ...base, pinyin: here.pinyin, gloss, more: [], readIn: word, others };
        }
        const [gloss, ...more] = here.english;
        return { ...base, pinyin: here.pinyin, gloss, more, readIn: word, others };
      },
    };
  }, [vocab, byGlyph, enrichment, charGloss, charParts, charReadings]);
}

// Character-level breakdown lookup: given a single glyph, find the
// vocab row whose simplified form is exactly that glyph and return
// its enrichment breakdown + pinyin + gloss. Backed by the shared
// `useVocab` + `useEnrichment` hooks so no new data pipeline.

import { useMemo } from "react";
import type { Breakdown, Vocab } from "../data/types.ts";
import { useVocab } from "../data/useVocab.ts";
import { useEnrichment } from "../data/useEnrichment.ts";

export type CharLookup = {
  vocab: Vocab;
  breakdown: Breakdown | null;
  pinyin: string;
  gloss: string;
};

export function useCharBreakdown(): {
  lookup: (glyph: string) => CharLookup | null;
} {
  const vocab = useVocab();
  const { data: enrichment } = useEnrichment();

  const byGlyph = useMemo(() => {
    const m = new Map<string, Vocab>();
    for (const v of vocab) {
      if (v.simplified.length === 1 && !m.has(v.simplified)) {
        m.set(v.simplified, v);
      }
    }
    return m;
  }, [vocab]);

  return useMemo(
    () => ({
      lookup: (glyph: string): CharLookup | null => {
        if (glyph.length !== 1) return null;
        const v = byGlyph.get(glyph);
        if (!v) return null;
        const entry = enrichment[v.id] ?? null;
        return {
          vocab: v,
          breakdown: entry?.breakdown ?? null,
          pinyin: v.pinyin,
          gloss: v.english[0] ?? "",
        };
      },
    }),
    [byGlyph, enrichment],
  );
}

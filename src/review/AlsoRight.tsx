// Under the character, once a card with the English on the front is flipped.

import { useMemo } from "react";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import type { Vocab } from "../data/types.ts";
import { useWordMeanings } from "../word-card/useWordMeanings.ts";
import { alsoRight } from "./sameMeaning.ts";

export function AlsoRight({ card }: { card: Vocab }) {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const meanings = useWordMeanings();
  const words = useMemo(() => (meanings ? alsoRight(card, vocab, progress, meanings) : []), [card, vocab, progress, meanings]);
  if (!words.length) return null;
  return (
    <p className="text-center text-base text-balance text-text-muted">
      Also right:{" "}
      {words.map((w, i) => (
        <span key={w.id}>
          {i ? ", " : ""}
          <span className="zh text-lg text-text">{w.simplified}</span> <span className="font-pinyin">{w.pinyin}</span>
        </span>
      ))}
    </p>
  );
}

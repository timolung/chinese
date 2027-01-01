// The front of a flashcard the other way round: what it means, and the Chinese is to be recalled.
// Only the meanings the learner has had. Its sound and pinyin would give it away.

import type { Vocab } from "../data/types.ts";
import { PosBadge } from "../ui/PosBadge.tsx";
import { splitMeanings } from "../word-card/meaningsHad.ts";
import { useMeaningsHad } from "../word-card/useMeaningsHad.ts";
import { useWordMeanings } from "../word-card/useWordMeanings.ts";

export function EnglishFront({ card }: { card: Vocab }) {
  const had = useMeaningsHad();
  const meanings = useWordMeanings()?.[card.simplified];
  const open = splitMeanings(card.simplified, meanings, card.hsk_level, had).open;
  const lines = open.length ? open.map((m) => m.en.join("; ")) : [card.english.join("; ")];
  return (
    <>
      <p className="text-sm text-text-muted">How do you say it in Chinese?</p>
      <ul className="space-y-2 text-center text-2xl leading-snug text-balance text-text">
        {lines.map((line) => <li key={line}>{line}</li>)}
      </ul>
      {card.pos ? <PosBadge pos={card.pos} /> : null}
    </>
  );
}

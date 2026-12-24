// Two characters that got mixed up, the right one first.

import { useMemo } from "react";
import type { Vocab } from "../data/types.ts";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { CharacterRow } from "./CharacterRow.tsx";
import type { Deck, MixUp } from "./round.ts";

// The easiest word using the character, preferring ones already studied and
// longer than the character itself.
function exampleFor(char: string, { vocab, progress }: Deck): Vocab | undefined {
  const rank = (v: Vocab) =>
    ((progress[v.id]?.status ?? "new") === "new" ? 100 : 0) +
    v.hsk_level * 2 +
    (v.simplified.length === 1 ? 1 : 0);
  return vocab
    .filter((v) => v.simplified.includes(char))
    .sort((a, b) => rank(a) - rank(b))[0];
}

export function Compare({
  mixUp: { question, picked },
  deck,
  onOpen,
}: {
  mixUp: MixUp;
  deck: Deck;
  onOpen: (token: WordPopupToken) => void;
}) {
  const { word, answer } = question;
  const pickedExample = useMemo(() => exampleFor(picked, deck), [picked, deck]);

  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      <CharacterRow char={answer} example={word} color="text-accent" deck={deck} onOpen={onOpen} />
      <CharacterRow
        char={picked}
        example={pickedExample}
        color="text-[var(--warn)]"
        deck={deck}
        note={<span className="shrink-0 text-xs text-[var(--warn)]">You picked</span>}
        onOpen={onOpen}
      />
    </ul>
  );
}

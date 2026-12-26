// A character on the recap: its sound and meaning, and a word that uses it.
// Tapping either opens its definition.

import type { ReactNode } from "react";
import { useCharBreakdown } from "../breakdown-drilldown/useCharBreakdown.ts";
import type { Vocab } from "../data/types.ts";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import type { Deck } from "./round.ts";

export function CharacterRow({
  char,
  example,
  color,
  deck,
  note,
  onOpen,
}: {
  char: string;
  example?: Vocab;
  color: string;
  deck: Deck;
  note?: ReactNode;
  onOpen: (token: WordPopupToken) => void;
}) {
  const { lookup } = useCharBreakdown();
  // Answering in English asks about the character alone, so show the same
  // reading here.
  const info = lookup(char, deck.meaning ? char : (example?.simplified ?? char));
  return (
    <li>
      <button
        type="button"
        onClick={() =>
          onOpen({
            text: char,
            vocab_id: info?.vocab?.id ?? null,
            cedict: info
              ? { pinyin: info.pinyin, english: [info.gloss, ...(info.more ?? [])] }
              : undefined,
          })
        }
        data-tap="tint"
        className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-surface-raised"
      >
        <span className={`zh text-4xl leading-none ${color}`}>{char}</span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="font-display text-base">{info?.pinyin}</span>{" "}
          <span className="text-text-muted">{deck.meaning?.(char)?.label ?? info?.gloss}</span>
        </span>
        {note}
      </button>
      {example && example.simplified !== char ? (
        <button
          type="button"
          onClick={() => onOpen({ text: example.simplified, vocab_id: example.id })}
          data-tap="tint"
          className="-mt-2 block w-full truncate pb-3 pl-[4.25rem] pr-4 pt-1 text-left text-sm text-text-dim hover:bg-surface-raised"
        >
          <span className="zh text-text-muted">{example.simplified}</span> {example.english[0]}
        </button>
      ) : null}
    </li>
  );
}

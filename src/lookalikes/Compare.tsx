// The choices side by side after answering: sound, meaning and a word that
// uses each, all of which open their definition. The right one first, then the
// one picked by mistake.

import { useMemo } from "react";
import { useCharBreakdown } from "../breakdown-drilldown/useCharBreakdown.ts";
import type { Vocab } from "../data/types.ts";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import type { Deck, Question } from "./round.ts";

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
  question,
  picked,
  deck,
  onOpen,
}: {
  question: Question;
  picked: string;
  deck: Deck;
  onOpen: (token: WordPopupToken) => void;
}) {
  const { lookup } = useCharBreakdown();
  const { word, answer, choices } = question;
  const rows = useMemo(() => {
    const order = new Set([answer, picked, ...choices]);
    return [...order].map((char) => ({
      char,
      example: char === answer ? word : exampleFor(char, deck),
    }));
    // The comparison shouldn't change while it is on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question, picked]);

  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      {rows.map(({ char, example }) => {
        // Answering in English asks about the character alone, so show the same
        // reading here.
        const info = lookup(char, deck.meaning ? char : (example?.simplified ?? char));
        return (
          <li key={char}>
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
              className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-surface-raised"
            >
              <span
                className={`zh text-4xl leading-none ${char === answer ? "text-accent" : char === picked ? "text-[var(--warn)]" : "text-text"}`}
              >
                {char}
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="font-display text-base">{info?.pinyin}</span>{" "}
                <span className="text-text-muted">{deck.meaning?.(char)?.label ?? info?.gloss}</span>
              </span>
              {char === picked && char !== answer ? (
                <span className="shrink-0 text-xs text-[var(--warn)]">You picked</span>
              ) : null}
            </button>
            {example && example.simplified !== char ? (
              <button
                type="button"
                onClick={() => onOpen({ text: example.simplified, vocab_id: example.id })}
                className="-mt-2 block w-full truncate pb-3 pl-[4.25rem] pr-4 pt-1 text-left text-sm text-text-dim hover:bg-surface-raised"
              >
                <span className="zh text-text-muted">{example.simplified}</span>{" "}
                {example.english[0]}
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

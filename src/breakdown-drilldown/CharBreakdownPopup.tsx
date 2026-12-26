// Secondary popup for a single character's own breakdown. Positioned
// above the primary word popup so the word stays visible beneath.
// No drill-down inside this popup — the glyph list is inert.

import { BreakdownPanel } from "../ui/BreakdownPanel.tsx";
import { WordHeader } from "../ui/WordHeader.tsx";
import { WordGlosses } from "../ui/WordGlosses.tsx";
import type { CharLookup } from "./useCharBreakdown.ts";

type Props = {
  glyph: string;
  lookup: CharLookup | null;
  onClose?: () => void;
};

export function CharBreakdownPopup({ glyph, lookup, onClose }: Props) {
  return (
    <div className="rise pointer-events-none fixed inset-x-0 bottom-32 z-[60] flex justify-center p-3 sm:bottom-40">
      <div
        onClick={(e) => {
          e.stopPropagation();
          onClose?.();
        }}
        className="pointer-events-auto w-full max-w-sm cursor-pointer space-y-3 rounded-lg border border-accent-border bg-surface/95 p-4 shadow-md backdrop-blur"
      >
        <WordHeader
          text={glyph}
          pinyin={lookup?.pinyin}
          meta={
            lookup?.readIn
              ? `In ${lookup.readIn}`
              : lookup?.vocab
                ? `HSK ${lookup.vocab.hsk_level}`
                : lookup
                  ? "Not an HSK word on its own"
                  : "Not in vocab"
          }
          size="sm"
          speak={false}
        />
        {lookup?.gloss ? (
          <WordGlosses english={[lookup.gloss, ...(lookup.more ?? [])]} size="sm" />
        ) : null}
        {lookup && lookup.others.length > 0 ? (
          <p className="text-xs text-text-dim">
            Also{" "}
            {lookup.others.map((o, i) => (
              <span key={o.pinyin}>
                {i > 0 ? "; " : null}
                <span className="text-text">{o.pinyin}</span>
                {o.word ? (
                  <>
                    , as in <span className="zh">{o.word}</span>
                  </>
                ) : (
                  " on its own"
                )}
              </span>
            ))}
          </p>
        ) : null}
        {lookup?.breakdown ? (
          <BreakdownPanel breakdown={lookup.breakdown} />
        ) : lookup && !lookup.vocab ? null : (
          <div className="rounded-md border border-border bg-surface-raised p-3 text-xs text-text-dim">
            (no breakdown)
          </div>
        )}
      </div>
    </div>
  );
}

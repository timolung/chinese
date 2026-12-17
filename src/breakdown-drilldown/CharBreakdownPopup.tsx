// Secondary popup for a single character's own breakdown. Positioned
// above the primary word popup so the word stays visible beneath.
// No drill-down inside this popup — the glyph list is inert.

import { BreakdownPanel } from "../ui/BreakdownPanel.tsx";
import type { CharLookup } from "./useCharBreakdown.ts";

type Props = {
  glyph: string;
  lookup: CharLookup | null;
  onClose?: () => void;
};

export function CharBreakdownPopup({ glyph, lookup, onClose }: Props) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-32 z-[60] flex justify-center p-3 sm:bottom-40">
      <div
        onClick={(e) => {
          e.stopPropagation();
          onClose?.();
        }}
        className="pointer-events-auto w-full max-w-sm cursor-pointer space-y-3 rounded-lg border border-accent-border bg-surface/95 p-4 shadow-md backdrop-blur"
      >
        <div>
          <div className="zh text-4xl text-text">{glyph}</div>
          {lookup ? (
            <>
              <div className="mt-1 flex items-center gap-2">
                <span className="font-display text-sm text-text-muted">
                  {lookup.pinyin}
                </span>
                <span className="rounded-sm bg-surface-raised px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-text-dim">
                  HSK {lookup.vocab.hsk_level}
                </span>
              </div>
              {lookup.gloss ? (
                <div className="mt-0.5 text-xs text-text-dim">
                  {lookup.gloss}
                </div>
              ) : null}
            </>
          ) : (
            <div className="mt-1 text-xs text-text-dim">Not in vocab</div>
          )}
        </div>
        {lookup?.breakdown ? (
          <BreakdownPanel breakdown={lookup.breakdown} />
        ) : (
          <div className="rounded-md border border-border bg-surface-raised p-3 text-xs text-text-dim">
            (no breakdown)
          </div>
        )}
      </div>
    </div>
  );
}

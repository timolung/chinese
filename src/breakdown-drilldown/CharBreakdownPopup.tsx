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
        className="pointer-events-auto w-full max-w-sm cursor-pointer space-y-3 rounded-xl border border-neutral-600 bg-neutral-950/95 p-4 shadow-2xl backdrop-blur"
      >
        <div>
          <div className="zh text-4xl">{glyph}</div>
          {lookup ? (
            <>
              <div className="mt-1 text-sm text-neutral-300">
                {lookup.pinyin}
              </div>
              {lookup.gloss ? (
                <div className="mt-0.5 text-xs text-neutral-400">
                  {lookup.gloss}
                </div>
              ) : null}
            </>
          ) : (
            <div className="mt-1 text-xs text-neutral-500">
              Not in vocab
            </div>
          )}
        </div>
        {lookup?.breakdown ? (
          <BreakdownPanel breakdown={lookup.breakdown} />
        ) : (
          <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-3 text-xs text-neutral-500">
            (no breakdown)
          </div>
        )}
      </div>
    </div>
  );
}

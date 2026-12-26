// BreakdownPanel + tap-to-toggle drill-down + first-session hint.
// Drop-in replacement wherever a word's breakdown is shown (WordPopup,
// WordDetail, ReviewSession). Any component other than the word itself
// is tappable when it has data: characters of a multi-char word (意 in
// 不好意思) and parts of a single character (刍 and 心 in 急).

import { useMemo, useState } from "react";
import type { Breakdown } from "../data/types.ts";
import { BreakdownPanel } from "../ui/BreakdownPanel.tsx";
import { useCharBreakdown } from "./useCharBreakdown.ts";
import { CharBreakdownPopup } from "./CharBreakdownPopup.tsx";
import { useHintSeen } from "./hintSeen.ts";

const DRILLDOWN_TARGET_CLASS =
  "cursor-pointer underline decoration-dotted decoration-accent-border underline-offset-[6px] transition-colors hover:decoration-accent touch-manipulation";

type Props = {
  word: string;
  breakdown: Breakdown | null;
};

export function BreakdownWithDrillDown({ word, breakdown }: Props) {
  const { lookup } = useCharBreakdown();
  const { seen: hintSeen, markSeen } = useHintSeen();
  const [activeGlyph, setActiveGlyph] = useState<string | null>(null);

  const availableGlyphs = useMemo(() => {
    if (!breakdown?.components) return new Set<string>();
    const s = new Set<string>();
    for (const c of breakdown.components) {
      if (c.glyph !== word && lookup(c.glyph, word)) s.add(c.glyph);
    }
    return s;
  }, [word, breakdown, lookup]);

  const renderDrillDown =
    availableGlyphs.size > 0
      ? (glyph: string) => {
          if (!availableGlyphs.has(glyph)) return null;
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveGlyph((prev) => (prev === glyph ? null : glyph));
                if (!hintSeen) markSeen();
              }}
              className={DRILLDOWN_TARGET_CLASS}
            >
              <span className="zh text-2xl">{glyph}</span>
            </button>
          );
        }
      : undefined;

  const showHint = !hintSeen && availableGlyphs.size > 0;
  const close = () => setActiveGlyph(null);

  return (
    <>
      <BreakdownPanel breakdown={breakdown} renderDrillDown={renderDrillDown} />
      {showHint ? (
        <p className="text-center text-xs text-text-dim">
          Tap a character for its own breakdown.
        </p>
      ) : null}
      {activeGlyph ? (
        <>
          <div
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
            className="dim fixed inset-0 z-[55] bg-black/40"
          />
          <CharBreakdownPopup
            glyph={activeGlyph}
            lookup={lookup(activeGlyph, word)}
            onClose={close}
          />
        </>
      ) : null}
    </>
  );
}

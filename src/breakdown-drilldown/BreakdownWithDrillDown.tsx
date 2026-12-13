// BreakdownPanel + press-and-hold drill-down + first-session hint.
// Drop-in replacement wherever a word's breakdown is shown and the
// word may have multiple characters (WordPopup, WordDetail,
// ReviewSession). Single-character words render as a plain
// BreakdownPanel with no affordance.

import { useMemo, useState } from "react";
import type { Breakdown } from "../data/types.ts";
import { BreakdownPanel } from "../ui/BreakdownPanel.tsx";
import { useCharBreakdown } from "./useCharBreakdown.ts";
import { HoldToDrillDown } from "./HoldToDrillDown.tsx";
import { CharBreakdownPopup } from "./CharBreakdownPopup.tsx";
import { useHintSeen } from "./hintSeen.ts";

const DRILLDOWN_TARGET_CLASS =
  "cursor-help underline decoration-dotted decoration-neutral-500 underline-offset-[6px]";

type Props = {
  word: string;
  breakdown: Breakdown | null;
};

export function BreakdownWithDrillDown({ word, breakdown }: Props) {
  const { lookup } = useCharBreakdown();
  const { seen: hintSeen, markSeen } = useHintSeen();
  const [heldGlyph, setHeldGlyph] = useState<string | null>(null);

  const isMultiChar = word.length > 1;

  const availableGlyphs = useMemo(() => {
    if (!isMultiChar || !breakdown?.components) return new Set<string>();
    const s = new Set<string>();
    for (const c of breakdown.components) {
      if (lookup(c.glyph)) s.add(c.glyph);
    }
    return s;
  }, [isMultiChar, breakdown, lookup]);

  const renderDrillDown = isMultiChar
    ? (glyph: string) => {
        if (!availableGlyphs.has(glyph)) return null;
        return (
          <HoldToDrillDown
            className={DRILLDOWN_TARGET_CLASS}
            onHoldStart={() => {
              setHeldGlyph(glyph);
              if (!hintSeen) markSeen();
            }}
            onHoldEnd={() => setHeldGlyph(null)}
          >
            <span className="zh text-2xl">{glyph}</span>
          </HoldToDrillDown>
        );
      }
    : undefined;

  const showHint = !hintSeen && isMultiChar && availableGlyphs.size > 0;

  return (
    <>
      <BreakdownPanel breakdown={breakdown} renderDrillDown={renderDrillDown} />
      {showHint ? (
        <p className="text-center text-xs text-neutral-500">
          Hold a character for its own breakdown.
        </p>
      ) : null}
      {heldGlyph ? (
        <CharBreakdownPopup glyph={heldGlyph} lookup={lookup(heldGlyph)} />
      ) : null}
    </>
  );
}

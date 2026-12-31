// Three-step hint for unfamiliar choices and tiles:
// 0 off → 1 pinyin (green outline, "Show eng") → 2 pinyin + English
// (green fill, "Hide hint") → back to 0.

import type { Vocab } from "../data/types.ts";
import type { Sentence } from "../sentences/types.ts";

export type HintLevel = 0 | 1 | 2;

export const nextHint = (l: HintLevel): HintLevel => ((l + 1) % 3) as HintLevel;

// Short English gloss for under-word display: the first definition with
// parenthetical notes and anything after ";" dropped. Never truncated
// mid-word; callers let it wrap.
export function shortGloss(v: Vocab): string {
  const first = v.english[0] ?? "";
  const core = first
    .replace(/\s*\([^)]*\)/g, "") // (notes)
    .replace(/\s*\[[^\]]*\]/g, "") // [pin1 yin1] refs
    .replace(/[\p{Script=Han}|]+/gu, "") // embedded hanzi refs
    .split(/[;:]/)[0]
    .replace(/[\s,]+$/, "")
    .trim();
  return core || first;
}

// The same for a word of a sentence: what it means there, if known. Its other choices and tiles
// get their usual meaning.
export function glossIn(sentence: Sentence, literal: string[] | null, v: Vocab): string {
  const there = literal?.[sentence.tok.indexOf(v.simplified)];
  return there && !there.endsWith("…") ? there : shortGloss(v);
}

const STYLE: Record<HintLevel, string> = {
  0: "border-border text-text-dim hover:text-accent",
  1: "border-accent text-accent",
  2: "border-accent-border bg-accent-bg text-accent-fg",
};

export function HintButton({
  level,
  count,
  onCycle,
}: {
  level: HintLevel;
  count: number;
  onCycle: () => void;
}) {
  if (count === 0) return null;
  return (
    <button
      type="button"
      onClick={onCycle}
      className={"rounded-sm border px-2 py-0.5 text-xs transition-colors " + STYLE[level]}
    >
      {level === 0 ? `Hint (${count})` : level === 1 ? "Show eng" : "Hide hint"}
    </button>
  );
}

// Under an answered sentence: what a pattern in it means, if you couldn't tell
// from its words. A tap opens the grammar note.

import { useState } from "react";
import { patternIn } from "./patterns.ts";
import type { Sentence } from "./types.ts";
import { useGrammarPoints } from "./useGrammarPoints.ts";

export function PatternLine({ sentence }: { sentence: Sentence }) {
  const pattern = patternIn(sentence);
  return pattern ? <Line key={sentence.id} {...pattern} /> : null;
}

function Line({ zh, en, note }: NonNullable<ReturnType<typeof patternIn>>) {
  const [open, setOpen] = useState(false);
  const text = useGrammarPoints()?.find((p) => p.id === note)?.note;
  const line = (
    <>
      <span className="zh text-lg text-text">{zh}</span> = {en}
    </>
  );
  const box = "w-full rounded-lg border border-border px-3 py-2 text-left text-base text-text-muted";
  if (!text) return <p className={box}>{line}</p>;
  return (
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={box + " min-h-11"}>
      <span className={open ? "" : "underline decoration-text-dim/50 decoration-dotted underline-offset-[6px]"}>{line}</span>
      {open ? <span className="mt-2 block text-sm leading-relaxed">{text}</span> : null}
    </button>
  );
}

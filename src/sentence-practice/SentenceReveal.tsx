// The answered sentence, where the question was: tappable words, its sound, pinyin and
// English, and right below it what a grammar pattern in it means.

import { useEffect, useRef } from "react";
import { PatternLine } from "../sentences/PatternLine.tsx";
import { SentencePlayButton } from "../sentences/SentencePlayButton.tsx";
import { segmentSentence } from "../sentences/segments.ts";
import type { Sentence } from "../sentences/types.ts";
import { getSoundOn } from "../settings/useSoundPref.ts";
import { Tap, useIsVocab } from "./Tap.tsx";

export function SentenceReveal({
  sentence,
  srcRef,
  onWordTap,
  asked,
  right = false,
  still = false,
}: {
  sentence: Sentence;
  srcRef: string;
  onWordTap?: (word: string) => void;
  asked?: Map<number, boolean>; // the words that were blank, by place in `tok`: filled in right?
  right?: boolean; // the sentence was built right
  still?: boolean; // don't scroll to it
}) {
  const revealRef = useRef<HTMLDivElement>(null);
  const isVocab = useIsVocab();
  // The page may have been scrolled down to the choices.
  useEffect(() => {
    if (!still) revealRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [still]);
  let tokIndex = -1;
  return (
    <div ref={revealRef} className="scroll-mt-4 scroll-mb-32 space-y-2">
      <div
        className={"space-y-1 rounded-lg border bg-surface p-4 " + (right ? "animate-right border-accent" : "border-border")}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="zh text-2xl text-text">
            {segmentSentence(sentence).map((seg, i) => {
              if (seg.kind !== "token") return <span key={i}>{seg.text}</span>;
              const filled = asked?.get(++tokIndex);
              const color = filled === undefined ? "" : filled ? "text-accent" : "text-[var(--warn)]";
              return <Tap key={i} word={seg.text} onWordTap={onWordTap} isVocab={isVocab} className={color} />;
            })}
          </p>
          <SentencePlayButton
            key={sentence.id}
            sentence={sentence}
            srcRef={srcRef}
            autoPlay={getSoundOn("practiceAnswers")}
            className="h-11 w-11 shrink-0 rounded-full text-base"
          />
        </div>
        <p className="text-base text-text-muted">{sentence.py}</p>
        <p className="text-base text-text-dim">{sentence.en}</p>
      </div>
      <PatternLine sentence={sentence} />
    </div>
  );
}

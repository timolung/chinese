// The answer tile: sentence with tappable words, audio, pinyin, English.

import { useEffect, useRef } from "react";
import { SentencePlayButton } from "../sentences/SentencePlayButton.tsx";
import { segmentSentence } from "../sentences/segments.ts";
import type { Sentence } from "../sentences/types.ts";
import { getSoundOn } from "../settings/useSoundPref.ts";
import { Tap, useIsVocab } from "./Tap.tsx";

export function SentenceReveal({
  sentence,
  srcRef,
  autoPlay = true,
  onWordTap,
}: {
  sentence: Sentence;
  srcRef: string;
  autoPlay?: boolean;
  onWordTap?: (word: string) => void;
}) {
  const revealRef = useRef<HTMLDivElement>(null);
  const isVocab = useIsVocab();
  // Tall exercises (word order) can push this under the fixed bottom
  // bar; bring it into view when it appears.
  useEffect(() => {
    revealRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);
  return (
    <div
      ref={revealRef}
      className="scroll-mb-32 space-y-1 rounded-lg border border-border bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="zh text-2xl text-text">
          {segmentSentence(sentence).map((seg, i) =>
            seg.kind === "token" ? (
              <Tap key={i} word={seg.text} onWordTap={onWordTap} isVocab={isVocab} />
            ) : (
              <span key={i}>{seg.text}</span>
            ),
          )}
        </p>
        <SentencePlayButton
          key={sentence.id}
          sentence={sentence}
          srcRef={srcRef}
          autoPlay={autoPlay && getSoundOn("practiceAnswers")}
          className="h-9 w-9 shrink-0 rounded-full text-base"
        />
      </div>
      <p className="text-base text-text-muted">{sentence.py}</p>
      <p className="text-base text-text-dim">{sentence.en}</p>
    </div>
  );
}

// The line to reply to: tappable words and its sound, with pinyin and English
// once the reply is checked.

import { SentencePlayButton } from "../sentences/SentencePlayButton.tsx";
import { segmentSentence } from "../sentences/segments.ts";
import type { Sentence } from "../sentences/types.ts";
import { Tap, useIsVocab } from "../sentence-practice/Tap.tsx";
import { useUnfamiliar } from "../sentence-practice/useUnfamiliar.ts";

export function Question({
  sentence,
  done,
  onWordTap,
}: {
  sentence: Sentence;
  done: boolean;
  onWordTap: (word: string) => void;
}) {
  const isVocab = useIsVocab();
  const unfamiliar = useUnfamiliar();
  return (
    <div className="space-y-1">
      <div className="flex items-start justify-between gap-3">
        <p className="zh text-2xl text-text">
          {segmentSentence(sentence).map((seg, i) =>
            seg.kind === "token" ? (
              <Tap key={i} word={seg.text} onWordTap={onWordTap} isVocab={isVocab} underline={done || !!unfamiliar(seg.text)} />
            ) : (
              <span key={i}>{seg.text}</span>
            ),
          )}
        </p>
        <SentencePlayButton sentence={sentence} srcRef="" className="h-11 w-11 shrink-0 rounded-full text-base" />
      </div>
      {done ? (
        <>
          <p className="text-base text-text-muted">{sentence.py}</p>
          <p className="text-base text-text-dim">{sentence.en}</p>
        </>
      ) : null}
    </div>
  );
}

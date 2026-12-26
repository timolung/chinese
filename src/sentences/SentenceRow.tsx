// One sentence: Chinese with target highlighted and tappable tokens,
// reveal cycle (zh → +pinyin → +English), audio. The reveal button
// names what the next tap shows.

import { useState } from "react";
import { segmentSentence } from "./segments.ts";
import { SentencePlayButton } from "./SentencePlayButton.tsx";
import { autoSpeak } from "../speech/autoSpeak.ts";
import type { Sentence } from "./types.ts";

type Props = {
  sentence: Sentence;
  srcRef: string;
  unknown: number;
  target: string | null;
  isVocab: (word: string) => boolean;
  onTokenTap: (word: string) => void;
};

const REVEAL_LABEL = ["+py", "+en", "hide"] as const;

export function SentenceRow({
  sentence,
  srcRef,
  unknown,
  target,
  isVocab,
  onTokenTap,
}: Props) {
  const [reveal, setReveal] = useState<0 | 1 | 2>(0);
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <li className="space-y-1.5 py-3" onClick={stop}>
      <p className="zh text-lg leading-relaxed text-text">
        {segmentSentence(sentence).map((seg, i) =>
          seg.kind === "token" && isVocab(seg.text) ? (
            <button
              key={i}
              type="button"
              data-tap="tint"
              onClick={() => {
                onTokenTap(seg.text);
                autoSpeak("sentenceWords", seg.text);
              }}
              className={
                "rounded-sm transition-colors hover:bg-surface-raised " +
                (seg.text === target
                  ? "text-accent underline underline-offset-4"
                  : "underline decoration-text-dim/50 decoration-dotted underline-offset-[6px]")
              }
            >
              {seg.text}
            </button>
          ) : (
            <span key={i}>{seg.text}</span>
          ),
        )}
      </p>
      {reveal >= 1 ? (
        <p className="text-sm text-text-muted">{sentence.py}</p>
      ) : null}
      {reveal >= 2 ? (
        <p className="text-sm text-text-dim">{sentence.en}</p>
      ) : null}
      <div className="flex items-center gap-2 text-xs text-text-dim">
        <span>
          HSK {sentence.lvl === 7 ? "7–9" : sentence.lvl}
          {" · "}
          {unknown === 0 ? "all known" : `+${unknown} new`}
        </span>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => setReveal(((reveal + 1) % 3) as 0 | 1 | 2)}
          aria-label={["Show pinyin", "Show English", "Hide pinyin and English"][reveal]}
          className="rounded-sm border border-border px-2 py-0.5 hover:text-accent"
        >
          {REVEAL_LABEL[reveal]}
        </button>
        <SentencePlayButton
          sentence={sentence}
          srcRef={srcRef}
          className="h-7 w-7 rounded-full text-sm"
        />
      </div>
    </li>
  );
}

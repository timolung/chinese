// English → type Chinese. Check always shows the reference (shared words
// highlighted, pinyin). Exact answers grade themselves (Next); otherwise
// a bottom bar to self-grade, and a grade moves on. A literal word-by-word gloss can be shown
// under the (often loose) English, and sits under each word in the
// reference after checking.

import { useState } from "react";
import { segmentSentence } from "../sentences/segments.ts";
import { SentencePlayButton } from "../sentences/SentencePlayButton.tsx";
import { getSoundOn } from "../settings/useSoundPref.ts";
import { stopSentence } from "../sentences/playSentence.ts";
import { Tap, useIsVocab } from "./Tap.tsx";
import { isExactTranslation, matchedTokens } from "./grading.ts";
import type { ExerciseProps } from "./exerciseProps.ts";
import type { Grade } from "./types.ts";
import { GradeBar } from "./GradeBar.tsx";
import { LiteralToggle } from "./LiteralToggle.tsx";
import { useLiteral } from "./useLiteral.ts";

export function Translate({
  sentence,
  result,
  onAnswer,
  srcRef,
  onWordTap,
  onNext,
  onSkip,
}: ExerciseProps) {
  const isVocab = useIsVocab();
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);
  const literal = useLiteral(sentence.id);

  function check() {
    setChecked(true);
    // Exact match grades itself: same answer tile, shell shows Next.
    if (isExactTranslation(text, sentence.zh)) onAnswer("correct", text);
  }

  // Self-grade: record and move on in one tap (like flashcard ratings).
  function grade(g: Grade) {
    onAnswer(g, text);
    stopSentence();
    onNext?.();
  }

  const showCompare = checked || result;
  const hits = matchedTokens(text, sentence.tok);
  let tokIdx = 0; // walks sentence.tok alongside token segments

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="font-display text-2xl text-text">{sentence.en}</p>
        <LiteralToggle glosses={literal} />
      </div>
      <textarea
        lang="zh-CN"
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={!!showCompare}
        rows={2}
        placeholder="Type in Chinese…"
        className="zh w-full rounded-lg border border-border bg-surface p-3 text-2xl text-text outline-none focus:border-accent-border"
      />
      {!showCompare ? (
        <div className="flex gap-2">
          {onSkip ? (
            <button
              onClick={onSkip}
              className="flex-1 rounded-md border border-border bg-surface py-2.5 text-sm font-medium text-text transition-colors hover:border-accent-border hover:text-accent"
            >
              Skip
            </button>
          ) : null}
          <button
            onClick={check}
            disabled={!text.trim()}
            className="flex-1 rounded-md border border-accent-border bg-accent-bg py-2.5 text-sm font-medium text-accent-fg disabled:opacity-40"
          >
            Check
          </button>
        </div>
      ) : null}
      {showCompare ? (
        <div className="space-y-1 rounded-lg border border-border bg-surface p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wide text-text-dim">
              Reference
            </span>
            {srcRef ? (
              <SentencePlayButton
                sentence={sentence}
                srcRef={srcRef}
                autoPlay={getSoundOn("practiceAnswers")}
                className="h-8 w-8 rounded-full text-sm"
              />
            ) : null}
          </div>
          <p className="flex flex-wrap items-start gap-x-1 gap-y-2">
            {segmentSentence(sentence).map((seg, i, segs) => {
              // Punctuation rides along with the word before it, so it
              // never wraps onto a line by itself.
              if (seg.kind !== "token")
                return i === 0 ? (
                  <span key={i} className="zh text-2xl text-text">
                    {seg.text}
                  </span>
                ) : null;
              const gloss = literal?.[tokIdx++] ?? "";
              const after =
                segs[i + 1]?.kind === "plain" ? segs[i + 1].text : "";
              return (
                <span key={i} className="inline-flex flex-col items-center">
                  <span className="zh text-2xl text-text">
                    <Tap
                      word={seg.text}
                      onWordTap={onWordTap}
                      isVocab={isVocab}
                      className={
                        hits.has(seg.text)
                          ? "text-[var(--accent)]"
                          : "text-text"
                      }
                    />
                    {after}
                  </span>
                  {gloss ? (
                    <span className="max-w-[7rem] text-center text-[11px] leading-tight text-text-dim">
                      {gloss}
                    </span>
                  ) : null}
                </span>
              );
            })}
          </p>
          <p className="pt-1 text-sm text-text-muted">{sentence.py}</p>
        </div>
      ) : null}
      {checked && !result ? <GradeBar onGrade={grade} /> : null}
    </div>
  );
}

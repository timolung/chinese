// English → type Chinese. Exact match auto-grades; otherwise highlight
// shared words and self-grade.

import { useState } from "react";
import { segmentSentence } from "../sentences/segments.ts";
import { SentencePlayButton } from "../sentences/SentencePlayButton.tsx";
import { getSoundOn } from "../settings/useSoundPref.ts";
import { Tap, useIsVocab } from "./Tap.tsx";
import { isExactTranslation, matchedTokens } from "./grading.ts";
import type { ExerciseProps } from "./exerciseProps.ts";
import type { Grade } from "./types.ts";

export function Translate({ sentence, result, onAnswer, srcRef, onWordTap }: ExerciseProps) {
  const isVocab = useIsVocab();
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);

  function check() {
    if (isExactTranslation(text, sentence.zh)) onAnswer("correct", text);
    else setChecked(true);
  }

  const showCompare = checked || result;
  const hits = matchedTokens(text, sentence.tok);
  const grades: Array<[Grade, string, string]> = [
    ["wrong", "Missed", "border-[var(--warn)]/50 bg-[var(--warn)]/15 text-[var(--warn)]"],
    ["close", "Close", "border-[var(--highlight)]/50 bg-[var(--highlight)]/15 text-[var(--highlight)]"],
    ["correct", "Got it", "border-[var(--accent)]/50 bg-[var(--accent)]/15 text-[var(--accent)]"],
  ];

  return (
    <div className="space-y-4">
      <p className="font-display text-xl text-text">{sentence.en}</p>
      <textarea
        lang="zh-CN"
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={!!showCompare}
        rows={2}
        placeholder="Type in Chinese…"
        className="zh w-full rounded-lg border border-border bg-surface p-3 text-xl text-text outline-none focus:border-accent-border"
      />
      {!showCompare ? (
        <button
          onClick={check}
          disabled={!text.trim()}
          className="w-full rounded-md border border-accent-border bg-accent-bg py-2.5 text-sm font-medium text-accent-fg disabled:opacity-40"
        >
          Check
        </button>
      ) : null}
      {showCompare && result?.grade !== "correct" ? (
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
          <p className="zh text-xl">
            {segmentSentence(sentence).map((seg, i) =>
              seg.kind === "token" ? (
                <Tap
                  key={i}
                  word={seg.text}
                  onWordTap={onWordTap}
                  isVocab={isVocab}
                  className={hits.has(seg.text) ? "text-[var(--accent)]" : "text-text"}
                />
              ) : (
                <span key={i} className="text-text">
                  {seg.text}
                </span>
              ),
            )}
          </p>
        </div>
      ) : null}
      {checked && !result ? (
        <div className="grid grid-cols-3 gap-2">
          {grades.map(([g, label, cls]) => (
            <button
              key={g}
              onClick={() => onAnswer(g, text)}
              className={`rounded-lg border py-3 text-sm font-medium ${cls}`}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

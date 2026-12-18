// Sentence with the target blanked; pick 1 of 4.

import { useState } from "react";
import { useVocab } from "../data/useVocab.ts";
import { HintButton } from "./HintButton.tsx";
import { segmentSentence } from "../sentences/segments.ts";
import type { ExerciseProps } from "./exerciseProps.ts";
import { useUnfamiliar } from "./useUnfamiliar.ts";

export function FillIn({ item, sentence, result, onAnswer }: ExerciseProps) {
  const vocab = useVocab();
  const unfamiliar = useUnfamiliar();
  const [hint, setHint] = useState(false);
  const hintable = new Set(
    sentence.tok.filter((t) => t !== item.word && unfamiliar(t)),
  );
  const picked = result?.picked;
  const wrongPick =
    picked && picked !== item.word
      ? vocab.find((v) => v.simplified === picked)
      : undefined;

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <HintButton on={hint} count={hintable.size} onToggle={() => setHint(!hint)} />
      </div>
      <p className="zh text-2xl leading-relaxed text-text">
        {segmentSentence(sentence).map((seg, i) =>
          seg.kind === "token" && seg.text === item.word ? (
            <span
              key={i}
              className={
                "mx-0.5 inline-block min-w-[2.5em] border-b-2 text-center " +
                (!result
                  ? "border-text-dim text-transparent"
                  : result.grade === "correct"
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-[var(--warn)] text-[var(--warn)]")
              }
            >
              {result ? item.word : "＿"}
            </span>
          ) : hint && seg.kind === "token" && hintable.has(seg.text) ? (
            <ruby key={i}>
              {seg.text}
              <rt className="font-display text-[0.45em] text-text-dim">
                {unfamiliar(seg.text)!.pinyin}
              </rt>
            </ruby>
          ) : (
            <span key={i}>{seg.text}</span>
          ),
        )}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {item.choices!.map((c) => {
          const state = !result
            ? "idle"
            : c === item.word
              ? "right"
              : c === picked
                ? "wrong"
                : "dim";
          return (
            <button
              key={c}
              disabled={!!result}
              onClick={() => onAnswer(c === item.word ? "correct" : "wrong", c)}
              className={
                "zh rounded-lg border px-3 py-3 text-xl transition-colors " +
                {
                  idle: "border-border bg-surface hover:border-accent-border",
                  right: "border-[var(--accent)]/60 bg-[var(--accent)]/15 text-[var(--accent)]",
                  wrong: "border-[var(--warn)]/60 bg-[var(--warn)]/15 text-[var(--warn)]",
                  dim: "border-border bg-surface opacity-50",
                }[state]
              }
            >
              {c}
            </button>
          );
        })}
      </div>
      {wrongPick ? (
        <p className="text-sm text-text-muted">
          <span className="zh text-text">{wrongPick.simplified}</span>{" "}
          {wrongPick.pinyin} — {wrongPick.english.join("; ")}
        </p>
      ) : null}
    </div>
  );
}

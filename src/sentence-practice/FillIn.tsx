// Sentence with one or two blanks. Tap a choice to fill the next empty
// blank; tap a filled blank to clear it. Submits automatically once every
// blank is filled; then the answered sentence takes the place of the question. Words of the sentence open their cards at any time, choices
// after answering: before, a tap picks one, so new ones have a line below instead.

import { useState } from "react";
import { useVocab } from "../data/useVocab.ts";
import { answerSound } from "../feedback/answerSound.ts";
import { HintButton, nextHint, type HintLevel } from "./HintButton.tsx";
import { NewWords } from "./NewWords.tsx";
import { segmentSentence } from "../sentences/segments.ts";
import type { ExerciseProps } from "./exerciseProps.ts";
import { useUnfamiliar } from "./useUnfamiliar.ts";
import { useReviewPrefs } from "../settings/useReviewPrefs.ts";
import { SentenceReveal } from "./SentenceReveal.tsx";
import { Tap, useIsVocab } from "./Tap.tsx";
import { gradeBlanks } from "./blanks.ts";
import { autoSpeak } from "../speech/autoSpeak.ts";

export function FillIn({ item, sentence, result, onAnswer, onWordTap, srcRef }: ExerciseProps) {
  const isVocab = useIsVocab();
  const vocab = useVocab();
  const unfamiliar = useUnfamiliar();
  const { wordHints } = useReviewPrefs();
  const [tapped, setTapped] = useState<HintLevel>(0);
  const hint: HintLevel = wordHints ? 2 : tapped;
  const [showEnglish, setShowEnglish] = useState(false);

  const blanks = item.blanks ?? [sentence.tok.indexOf(item.word)];
  const answers = blanks.map((i) => sentence.tok[i]);
  const [filled, setFilled] = useState<(string | null)[]>(() => blanks.map(() => null));
  const shown: (string | null)[] = result
    ? (result.picked ?? "").split("|").map((x) => x || null)
    : filled;
  const used = new Set(shown.filter(Boolean) as string[]);

  const newWords = item.choices!.map(unfamiliar).filter((v) => !!v);

  function submit(next: (string | null)[]) {
    const f = next.map((x) => x ?? "");
    const grade = gradeBlanks(answers, f, item.word);
    answerSound(grade === "correct"); // every blank
    onAnswer(grade, f.join("|"));
  }

  function pick(c: string) {
    const slot = filled.indexOf(null);
    if (slot < 0 || used.has(c)) return;
    const next = filled.slice();
    next[slot] = c;
    setFilled(next);
    // Last blank filled → submit; the sentence plays, so don't read the
    // word over it.
    if (!next.includes(null)) submit(next);
    else autoSpeak("sentenceWords", c);
  }

  const wrongPicks = result
    ? answers
        .map((a, i) => (shown[i] && shown[i] !== a ? shown[i] : null))
        .filter(Boolean)
        .map((w) => vocab.find((v) => v.simplified === w))
        .filter((v) => !!v && !(hint === 2 && newWords.includes(v))) // said above
    : [];

  let tokIndex = -1;
  return (
    <div className="space-y-5">
      {result ? (
        <SentenceReveal
          sentence={sentence}
          srcRef={srcRef ?? ""}
          onWordTap={onWordTap}
          asked={new Map(blanks.map((at, b) => [at, shown[b] === answers[b]]))}
        />
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            {/* Without it more than one choice could fit the blank, so it is
                one tap away. */}
            {showEnglish ? (
              <p className="font-display text-xl text-text">{sentence.en}</p>
            ) : (
              <button
                type="button"
                onClick={() => setShowEnglish(true)}
                className="py-1 text-sm text-text-dim underline decoration-dotted underline-offset-4"
              >
                Show English
              </button>
            )}
            {wordHints ? null : (
              <HintButton level={hint} count={newWords.length} onCycle={() => setTapped(nextHint(tapped))} />
            )}
          </div>
          <p className="zh text-3xl leading-[1.8] text-text">
            {segmentSentence(sentence).map((seg, i) => {
              if (seg.kind !== "token") return <span key={i}>{seg.text}</span>;
              tokIndex++;
              const b = blanks.indexOf(tokIndex);
              if (b >= 0) {
                const val = shown[b];
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      if (val) setFilled(filled.map((x, j) => (j === b ? null : x)));
                    }}
                    className={
                      "mx-0.5 inline-block min-w-[2.5em] border-b-2 pb-0.5 text-center leading-tight " +
                      (val ? "border-accent text-accent" : "border-text-dim text-transparent")
                    }
                  >
                    {val ?? "＿"}
                  </button>
                );
              }
              // The gap keeps the dotted lines of two words apart.
              return <Tap key={i} word={seg.text} onWordTap={onWordTap} isVocab={isVocab} underline={!!unfamiliar(seg.text)} className="mx-0.5" />;
            })}
          </p>
        </>
      )}

      <div className={"grid gap-2 " + (item.choices!.length > 4 ? "grid-cols-3" : "grid-cols-2")}>
        {item.choices!.map((c) => {
          const state = !result
            ? used.has(c)
              ? "used"
              : "idle"
            : answers.includes(c)
              ? "right"
              : used.has(c)
                ? "wrong"
                : "dim";
          return (
            <button
              key={c}
              disabled={!result && used.has(c)}
              onClick={() => {
                if (!result) return pick(c);
                onWordTap?.(c);
                autoSpeak("sentenceWords", c);
              }}
              className={
                "zh flex h-16 items-center justify-center rounded-lg border px-3 text-2xl transition-colors " +
                {
                  idle: "border-border bg-surface hover:border-accent-border",
                  used: "border-border bg-surface text-transparent",
                  right:
                    "border-[var(--accent)]/60 bg-[var(--accent)]/15 text-[var(--accent)]" +
                    (result?.grade === "correct" ? " animate-right" : ""),
                  wrong: "animate-wrong border-[var(--warn)]/60 bg-[var(--warn)]/15 text-[var(--warn)]",
                  dim: "border-border bg-surface opacity-50",
                }[state]
              }
            >
              {c}
            </button>
          );
        })}
      </div>

      {hint > 0 ? <NewWords words={newWords} english={hint === 2} onWordTap={onWordTap} /> : null}

      {wrongPicks.map((w) => (
        <p key={w!.id} className="text-base text-text-muted">
          <span className="zh text-text">{w!.simplified}</span> {w!.pinyin} —{" "}
          {w!.english.join("; ")}
        </p>
      ))}
    </div>
  );
}

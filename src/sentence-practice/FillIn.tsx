// Sentence with one or two blanks. Tap a choice to fill the next empty
// blank; tap a filled blank to clear it. Submits automatically once every
// blank is filled. After answering, words and choices open word cards.

import { useRef, useState } from "react";
import { useVocab } from "../data/useVocab.ts";
import { answerSound } from "../feedback/answerSound.ts";
import { useLiteral } from "./useLiteral.ts";
import { HintButton, nextHint, glossIn, type HintLevel } from "./HintButton.tsx";
import { segmentSentence } from "../sentences/segments.ts";
import type { ExerciseProps } from "./exerciseProps.ts";
import { useSpreadHints } from "./useSpreadHints.ts";
import { useUnfamiliar } from "./useUnfamiliar.ts";
import { useReviewPrefs } from "../settings/useReviewPrefs.ts";
import { Tap, useIsVocab } from "./Tap.tsx";
import { gradeBlanks } from "./blanks.ts";
import { Annotated } from "./Annotated.tsx";
import { autoSpeak } from "../speech/autoSpeak.ts";

export function FillIn({ item, sentence, result, onAnswer, onWordTap }: ExerciseProps) {
  const isVocab = useIsVocab();
  const vocab = useVocab();
  const unfamiliar = useUnfamiliar();
  const { wordHints } = useReviewPrefs();
  const [tapped, setTapped] = useState<HintLevel>(0);
  const hint: HintLevel = wordHints ? 2 : tapped;
  const [showEnglish, setShowEnglish] = useState(false);
  const line = useRef<HTMLParagraphElement>(null);
  useSpreadHints(line, hint);

  const literal = useLiteral(sentence.id);
  const blanks = item.blanks ?? [sentence.tok.indexOf(item.word)];
  const answers = blanks.map((i) => sentence.tok[i]);
  const [filled, setFilled] = useState<(string | null)[]>(() => blanks.map(() => null));
  const shown: (string | null)[] = result
    ? (result.picked ?? "").split("|").map((x) => x || null)
    : filled;
  const used = new Set(shown.filter(Boolean) as string[]);

  const blankSet = new Set(blanks);
  // Hints cover unfamiliar context words and unfamiliar choices.
  const hintable = new Set([
    ...sentence.tok.filter((t, i) => !blankSet.has(i) && unfamiliar(t)),
    ...item.choices!.filter((c) => unfamiliar(c)),
  ]);
  const annotate = (w: string) => {
    const v = hint > 0 && hintable.has(w) ? unfamiliar(w) : null;
    return v
      ? { pinyin: v.pinyin, gloss: hint === 2 ? glossIn(sentence, literal, v) : undefined }
      : {};
  };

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
        .filter((v) => !!v)
    : [];

  let tokIndex = -1;
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        {/* Without it more than one choice could fit the blank, so it is
            one tap away. */}
        {showEnglish || result ? (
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
          <HintButton level={hint} count={hintable.size} onCycle={() => setTapped(nextHint(tapped))} />
        )}
      </div>
      <p ref={line} className="zh text-3xl leading-[3] text-text">
        {segmentSentence(sentence).map((seg, i) => {
          if (seg.kind !== "token") return <span key={i}>{seg.text}</span>;
          tokIndex++;
          const b = blanks.indexOf(tokIndex);
          if (b >= 0) {
            const val = shown[b];
            const right = result ? val === answers[b] : null;
            return (
              <button
                key={i}
                type="button"
                onClick={() => {
                  if (result) {
                    onWordTap?.(answers[b]);
                    autoSpeak("sentenceWords", answers[b]);
                  }
                  else if (val) setFilled(filled.map((x, j) => (j === b ? null : x)));
                }}
                className={
                  "mx-0.5 inline-block min-w-[2.5em] border-b-2 pb-0.5 text-center leading-tight " +
                  (right === null
                    ? val
                      ? "border-accent text-accent"
                      : "border-text-dim text-transparent"
                    : right
                      ? "border-[var(--accent)] text-[var(--accent)]"
                      : "border-[var(--warn)] text-[var(--warn)]")
                }
              >
                {result ? answers[b] : (val ?? "＿")}
              </button>
            );
          }
          return hint > 0 && hintable.has(seg.text) ? (
            <Tap key={i} word={seg.text} onWordTap={onWordTap} isVocab={isVocab}>
              <Annotated {...annotate(seg.text)}>{seg.text}</Annotated>
            </Tap>
          ) : (
            <Tap key={i} word={seg.text} onWordTap={onWordTap} isVocab={isVocab} />
          );
        })}
      </p>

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
                "zh flex h-20 items-center justify-center rounded-lg border px-3 text-2xl transition-colors " +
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
              {state === "used" ? c : <Annotated {...annotate(c)}>{c}</Annotated>}
            </button>
          );
        })}
      </div>

      {wrongPicks.map((w) => (
        <p key={w!.id} className="text-base text-text-muted">
          <span className="zh text-text">{w!.simplified}</span> {w!.pinyin} —{" "}
          {w!.english.join("; ")}
        </p>
      ))}
    </div>
  );
}

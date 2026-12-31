// Chinese → type English, the other way round from Translate.tsx. Check always
// shows the reference (shared words highlighted, pinyin). The same words grade
// themselves (Next); otherwise, since there are many right translations, a
// bottom bar to self-grade, and a grade moves on.

import { useState } from "react";
import { answerSound } from "../feedback/answerSound.ts";
import { stopSentence } from "../sentences/playSentence.ts";
import { PatternLine } from "../sentences/PatternLine.tsx";
import { segmentSentence } from "../sentences/segments.ts";
import { SentencePlayButton } from "../sentences/SentencePlayButton.tsx";
import { getSoundOn } from "../settings/useSoundPref.ts";
import { AnswerBox } from "./AnswerBox.tsx";
import type { ExerciseProps } from "./exerciseProps.ts";
import { GradeBar } from "./GradeBar.tsx";
import { isExactEnglish, matchEnglish } from "./grading.ts";
import { LiteralToggle } from "./LiteralToggle.tsx";
import { Tap, useIsVocab } from "./Tap.tsx";
import type { Grade } from "./types.ts";
import { useLiteral } from "./useLiteral.ts";

export function Read({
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
  const done = checked || !!result;

  function check() {
    setChecked(true);
    if (isExactEnglish(text, sentence.en)) {
      answerSound(true);
      onAnswer("correct", text);
    }
  }

  // Self-grade: record and move on in one tap (like flashcard ratings).
  function grade(g: Grade) {
    onAnswer(g, text);
    stopSentence();
    onNext?.();
  }

  return (
    <div className="space-y-4">
      <p className="zh text-3xl leading-relaxed text-text">
        {/* Word cards give the meaning away, so only once checked. */}
        {done
          ? segmentSentence(sentence).map((seg, i) =>
              seg.kind === "token" ? (
                <Tap key={i} word={seg.text} onWordTap={onWordTap} isVocab={isVocab} />
              ) : (
                <span key={i}>{seg.text}</span>
              ),
            )
          : sentence.zh}
      </p>
      <AnswerBox
        lang="en"
        text={text}
        onChange={setText}
        checked={done}
        onCheck={check}
        onSkip={onSkip}
      />
      {done ? (
        <div
          className={
            "space-y-1 rounded-lg border border-border bg-surface p-3 " +
            (result?.grade === "correct" ? "animate-right" : "")
          }
        >
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wide text-text-dim">Reference</span>
            {srcRef ? (
              <SentencePlayButton
                sentence={sentence}
                srcRef={srcRef}
                autoPlay={getSoundOn("practiceAnswers")}
                className="h-8 w-8 rounded-full text-sm"
              />
            ) : null}
          </div>
          <p className="font-display text-xl text-text">
            {matchEnglish(text, sentence.en).map((w, i) => (
              <span key={i} className={w.hit ? "text-[var(--accent)]" : undefined}>
                {w.text}
              </span>
            ))}
          </p>
          <p className="pt-1 text-sm text-text-muted">{sentence.py}</p>
          <LiteralToggle glosses={literal} />
        </div>
      ) : null}
      {done ? <PatternLine sentence={sentence} /> : null}
      {checked && !result ? <GradeBar onGrade={grade} /> : null}
    </div>
  );
}

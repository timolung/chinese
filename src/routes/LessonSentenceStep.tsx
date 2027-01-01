// One sentence exercise in a lesson, using sentence practice's exercises.

import { useMemo, useRef, useState, type ReactNode } from "react";
import type { Outcome } from "../lesson/engine.ts";
import { tokenPinyin } from "../lesson/tokenPinyin.ts";
import { WordHelp, type HelpWord } from "../lesson/WordHelp.tsx";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { mixUpsIn } from "../mix-ups/pairs.ts";
import { noteMixUps } from "../mix-ups/store.ts";
import { Question } from "../replies/Question.tsx";
import { ExerciseShell } from "../sentence-practice/ExerciseShell.tsx";
import type { ExerciseProps } from "../sentence-practice/exerciseProps.ts";
import { EXERCISE, isTyped } from "../sentence-practice/exercises.ts";
import { shortGloss } from "../sentence-practice/HintButton.tsx";
import type { Item, Result } from "../sentence-practice/types.ts";
import type { FullCtx } from "../sentence-practice/useBuildCtx.ts";
import { useLiteral } from "../sentence-practice/useLiteral.ts";
import { useUnfamiliar } from "../sentence-practice/useUnfamiliar.ts";
import { stopSentence } from "../sentences/playSentence.ts";
import type { Sentence } from "../sentences/types.ts";
import { WordOrder } from "../sentence-practice/WordOrder.tsx";
import { WordPopup, type WordPopupToken } from "../word-card/WordPopup.tsx";
import { noteRead } from "../past-words/reading.ts";
import type { WordAnswer } from "../past-words/store.ts";
import type { Asked } from "./lessonAnswer.ts";
import { otherMissed, outcomeOf } from "./lessonBlanks.ts";
import { answersIn, readIn } from "./lessonPast.ts";

const HAN = /\p{Script=Han}/u;

// Words of the sentence the learner hasn't met, never the one being tested.
function useHelp(sentence: Sentence | undefined, ctx: BuildCtx, target: string): HelpWord[] {
  const unfamiliar = useUnfamiliar();
  const literal = useLiteral(sentence?.id ?? "");
  if (!sentence) return [];
  const pinyin = tokenPinyin(sentence.tok, sentence.py);
  const out = new Map<string, HelpWord>();
  sentence.tok.forEach((word, i) => {
    if (!HAN.test(word) || word.includes(target)) return;
    const v = unfamiliar(word);
    if (!v && ctx.vocabByHeadword.has(word)) return; // already met
    // The literal gloss fits this sentence; the dictionary's may not.
    const inContext = literal?.[i] ?? "";
    const gloss = v && (!inContext || inContext.endsWith("…")) ? shortGloss(v) : inContext;
    out.set(word, { word, pinyin: v?.pinyin ?? pinyin?.[i] ?? "", gloss });
  });
  return [...out.values()];
}

export function LessonSentenceStep({
  ctx,
  build,
  turn,
  header,
  onAnswer,
  onNext,
  onSkip,
  onCantListen,
  onUnavailable,
}: {
  ctx: FullCtx;
  build: () => Item | null;
  turn: number;
  header: ReactNode;
  onAnswer: (outcome: Outcome, from: Asked, answers: WordAnswer[]) => void;
  onNext: () => void;
  onSkip: () => void; // translate only
  onCantListen?: () => void; // for the exercises after this one
  onUnavailable: () => void;
}) {
  // Built once, so answering doesn't swap the sentence.
  const [built] = useState(build);
  const [quiet, setQuiet] = useState(false);
  // The same sentence and tiles, with its English instead of its sound.
  const item = useMemo<Item | null>(
    () => (built?.type === "listen" && quiet ? { ...built, type: "order" } : built),
    [built, quiet],
  );
  const [result, setResult] = useState<Result | null>(null);
  // Translate answers and moves on in one tap, before state updates land.
  const answered = useRef(false);
  const tapped = useRef(new Set<string>());
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const sentence = item ? ctx.corpus.byId.get(item.sentenceId) : undefined;
  const help = useHelp(sentence, ctx, item?.word ?? "");

  if (!item || !sentence)
    return (
      <>
        {header}
        <div className="space-y-3 text-sm text-text-muted">
          <p>This exercise is no longer available.</p>
          <button
            onClick={onUnavailable}
            className="rounded-md border border-border bg-surface px-4 py-2 text-text transition-colors hover:border-accent-border hover:text-accent"
          >
            Next
          </button>
        </div>
      </>
    );

  const { question } = item;
  const Exercise = EXERCISE[item.type];
  const { srcRef } = ctx.corpus;
  const next = () => {
    if (!answered.current) return;
    noteRead(readIn(ctx, item, sentence.tok, tapped.current));
    onNext();
  };
  const onWordTap = (word: string) => {
    tapped.current.add(word);
    setPopup({ text: word, vocab_id: ctx.vocabByHeadword.get(word)?.id ?? null });
  };
  const exercise: ExerciseProps = {
    item,
    sentence,
    result,
    onAnswer: (grade, picked) => {
      if (answered.current) return;
      answered.current = true;
      setResult({ item, grade, picked });
      noteMixUps(mixUpsIn(item, sentence, picked, ctx.vocabByHeadword));
      const from = {
        sentenceId: item.sentenceId,
        type: item.type,
        reply: !!question,
        others: otherMissed(item, sentence.tok, picked),
      };
      onAnswer(outcomeOf(item.type, grade), from, answersIn(ctx, item, sentence.tok, grade, picked));
    },
    onWordTap,
    srcRef,
    onNext: next,
    onSkip,
    onCantListen: () => {
      stopSentence();
      setQuiet(true);
      onCantListen?.();
    },
  };

  return (
    <ExerciseShell
      header={header}
      position={turn}
      total={0}
      type={question ? "reply" : item.type}
      retry={false}
      result={result}
      onNext={next}
      onExit={() => {}}
    >
      {isTyped(item.type) ? <WordHelp words={help} /> : null}
      {question ? (
        <WordOrder
          {...exercise}
          prompt={(checked) => <Question sentence={question} done={checked} onWordTap={onWordTap} />}
        />
      ) : (
        <Exercise {...exercise} />
      )}
      {popup ? (
        <WordPopup token={popup} onClose={() => setPopup(null)} />
      ) : null}
    </ExerciseShell>
  );
}

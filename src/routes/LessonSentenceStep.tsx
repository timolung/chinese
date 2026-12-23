// One sentence exercise in a lesson, using sentence practice's exercises.

import { useRef, useState, type ReactNode } from "react";
import type { Outcome, Stage } from "../lesson/engine.ts";
import { tokenPinyin } from "../lesson/tokenPinyin.ts";
import { WordHelp, type HelpWord } from "../lesson/WordHelp.tsx";
import { makeItem, type BuildCtx } from "../sentence-practice/buildItems.ts";
import { ExerciseShell } from "../sentence-practice/ExerciseShell.tsx";
import { FillIn } from "../sentence-practice/FillIn.tsx";
import { shortGloss } from "../sentence-practice/HintButton.tsx";
import { Translate } from "../sentence-practice/Translate.tsx";
import type { ExerciseType, Grade, Item, Result } from "../sentence-practice/types.ts";
import type { FullCtx } from "../sentence-practice/useBuildCtx.ts";
import { useLiteral } from "../sentence-practice/useLiteral.ts";
import { useUnfamiliar } from "../sentence-practice/useUnfamiliar.ts";
import { WordOrder } from "../sentence-practice/WordOrder.tsx";
import type { Sentence } from "../sentences/types.ts";
import { WordPopup, type WordPopupToken } from "../word-card/WordPopup.tsx";

const EXERCISE = { fill: FillIn, order: WordOrder, translate: Translate };
const OUTCOME: Record<Grade, Outcome> = {
  correct: "correct",
  close: "partial",
  wrong: "miss",
};
const HAN = /\p{Script=Han}/u;

// An exercise for a word: a sentence it hasn't had this lesson, else the one
// it had longest ago. Any number of unfamiliar words is allowed (fewest
// first); otherwise most new words would never reach translate.
export function lessonItem(
  ctx: BuildCtx,
  wordId: string,
  type: ExerciseType,
  used: string[],
): Item | null {
  for (let i = 0; i <= used.length; i++) {
    const item = makeItem(ctx, wordId, [type], 1, new Set(used.slice(i)), Infinity);
    if (item) return item;
  }
  return null;
}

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
  wordId,
  stage,
  used,
  turn,
  header,
  onAnswer,
  onNext,
  onSkip,
  onUnavailable,
}: {
  ctx: FullCtx;
  wordId: string;
  stage: Stage;
  used: string[];
  turn: number;
  header: ReactNode;
  onAnswer: (outcome: Outcome, from: { sentenceId: string }) => void;
  onNext: () => void;
  onSkip: () => void; // translate only
  onUnavailable: () => void;
}) {
  // Built once, so answering doesn't swap the sentence.
  const [item] = useState(() =>
    stage === "flash" ? null : lessonItem(ctx, wordId, stage, used),
  );
  const [result, setResult] = useState<Result | null>(null);
  // Translate answers and moves on in one tap, before state updates land.
  const answered = useRef(false);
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

  const Exercise = EXERCISE[item.type];
  const { srcRef } = ctx.corpus;
  const next = () => {
    if (answered.current) onNext();
  };
  const onWordTap = (word: string) =>
    setPopup({ text: word, vocab_id: ctx.vocabByHeadword.get(word)?.id ?? null });

  return (
    <ExerciseShell
      header={header}
      position={turn}
      total={0}
      type={item.type}
      retry={false}
      sentence={sentence}
      srcRef={srcRef}
      result={result}
      onNext={next}
      onExit={() => {}}
      onWordTap={onWordTap}
      showReveal={item.type !== "translate"}
    >
      {item.type === "translate" ? <WordHelp words={help} /> : null}
      <Exercise
        item={item}
        sentence={sentence}
        result={result}
        onAnswer={(grade, picked) => {
          if (answered.current) return;
          answered.current = true;
          setResult({ item, grade, picked });
          onAnswer(OUTCOME[grade], { sentenceId: item.sentenceId });
        }}
        onWordTap={onWordTap}
        srcRef={srcRef}
        onNext={next}
        onSkip={onSkip}
      />
      {popup ? (
        <>
          <div onClick={() => setPopup(null)} className="fixed inset-0 z-40 bg-black/40" />
          <WordPopup token={popup} onClose={() => setPopup(null)} />
        </>
      ) : null}
    </ExerciseShell>
  );
}

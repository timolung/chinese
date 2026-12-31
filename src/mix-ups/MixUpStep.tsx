// "Which one is it?" A sentence with a gap, and only the two that were mixed up to
// fill it with. Then both show how they are said and what they mean.

import { useLayoutEffect, useState, type ReactNode } from "react";
import { useCharBreakdown } from "../breakdown-drilldown/useCharBreakdown.ts";
import { answerSound } from "../feedback/answerSound.ts";
import { shortMeaning } from "../games/meaning.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { shuffle } from "../sentence-practice/rng.ts";
import { Tap, useIsVocab } from "../sentence-practice/Tap.tsx";
import { useUnfamiliar } from "../sentence-practice/useUnfamiliar.ts";
import { segmentSentence } from "../sentences/segments.ts";
import { BottomBar, PRIMARY_BUTTON } from "../ui/BottomBar.tsx";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { WordPopupOverlay } from "../word-card/WordPopupOverlay.tsx";
import { DaysRight } from "./DaysRight.tsx";
import type { Pair } from "./pairs.ts";
import { needsMeaning, sentenceFor } from "./question.ts";

export function MixUpStep({
  pair,
  ctx,
  header,
  again = false,
  onAnswer,
  onNext,
}: {
  pair: Pair; // as it was before the answer
  ctx: BuildCtx;
  header: ReactNode;
  again?: boolean; // once more, which isn't saved with the pair
  onAnswer: (right: boolean) => void;
  onNext: () => void;
}) {
  const { w, a, b } = pair;
  const [sentence] = useState(() => sentenceFor(ctx, pair));
  const [choices] = useState(() => shuffle([a, b], ctx.rng));
  const [picked, setPicked] = useState<string | null>(null);
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const { lookup } = useCharBreakdown();
  const isVocab = useIsVocab();
  const unfamiliar = useUnfamiliar();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const word = ctx.vocabByHeadword.get(w);
  const open = (text: string) => setPopup({ text, vocab_id: ctx.vocabByHeadword.get(text)?.id ?? null });
  const withGap = w.split(a).flatMap((part, i) => [
    ...(i ? [<Gap key={i} text={a} shown={picked !== null} />] : []),
    part,
  ]);
  const about = (c: string) => {
    const v = ctx.vocabByHeadword.get(c);
    const char = c.length === 1 ? lookup(c, c === a ? w : c) : null;
    return {
      pinyin: char?.pinyin ?? v?.pinyin,
      meaning: v && !char?.readIn ? shortMeaning(v.english, c) : char?.gloss,
    };
  };

  return (
    <div className="space-y-5">
      {header}
      <h1 className="text-sm font-medium uppercase tracking-wide text-text-dim">Which one is it?</h1>
      <div className="min-h-28 space-y-2">
        <p className="zh text-3xl leading-relaxed text-text">
          {sentence
            ? segmentSentence(sentence).map((seg, i, all) => {
                if (seg.kind === "plain" && i > 0) return null; // with the word before it
                const after = all[i + 1]?.kind === "plain" ? all[i + 1].text : "";
                return (
                  <span key={i} className="whitespace-nowrap">
                    {seg.text === w ? withGap : <Tap word={seg.text} onWordTap={open} isVocab={isVocab} underline={!!picked || !!unfamiliar(seg.text)} />}
                    {after}
                  </span>
                );
              })
            : withGap}
        </p>
        {!sentence && word ? (
          <p className="text-base text-text-muted">
            <span className="font-pinyin">{word.pinyin}</span> · {shortMeaning(word.english, w)}
          </p>
        ) : null}
        {sentence && (picked || needsMeaning(pair, ctx.vocabByHeadword)) ? (
          <p className="text-base text-text-muted">{sentence.en}</p>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {choices.map((c) => {
          const look = !picked
            ? "border-border bg-surface hover:border-accent-border"
            : c === a
              ? `border-accent bg-accent-bg text-accent-fg ${picked === a ? "animate-right" : ""}`
              : c === picked
                ? "animate-wrong border-[var(--warn)] bg-surface text-[var(--warn)]"
                : "border-border bg-surface";
          return (
            <button
              key={c}
              type="button"
              onClick={() => {
                if (picked) return open(c);
                setPicked(c);
                answerSound(c === a);
                onAnswer(c === a);
              }}
              className={`flex h-36 min-w-0 touch-manipulation flex-col items-center justify-center rounded-lg border px-2 transition-colors ${look}`}
            >
              <span
                className={`zh leading-tight transition-transform ${c.length > 1 ? "text-3xl" : "text-5xl"} ${picked ? "" : "translate-y-8"}`}
              >{c}</span>
              {/* Room for it from the start, so nothing moves. */}
              <span className="mt-2 h-14 text-sm leading-tight">
                {picked ? (
                  <>
                    <span className="block font-pinyin">{about(c).pinyin}</span>
                    <span className="line-clamp-2">{about(c).meaning}</span>
                  </>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      {again ? null : <DaysRight before={pair.n} right={picked === null ? null : picked === a} />}
      <BottomBar>
        <button type="button" disabled={!picked} onClick={onNext} className={PRIMARY_BUTTON + " disabled:opacity-40"}>
          Next
        </button>
      </BottomBar>
      <WordPopupOverlay token={popup} onClose={() => setPopup(null)} />
    </div>
  );
}

function Gap({ text, shown }: { text: string; shown: boolean }) {
  return shown ? (
    <span className="text-accent">{text}</span>
  ) : (
    <span
      role="img"
      aria-label={text.length > 1 ? "missing word" : "missing character"}
      className="mx-1 inline-block h-[1em] border-b-2 border-text-dim align-baseline"
      style={{ width: `${text.length}em` }}
    />
  );
}

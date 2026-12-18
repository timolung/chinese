// Frame around one exercise: progress, exit, post-answer reveal, Next.

import { useEffect, useRef, type ReactNode } from "react";
import { SentencePlayButton } from "../sentences/SentencePlayButton.tsx";
import type { Sentence } from "../sentences/types.ts";
import type { Result } from "./types.ts";
import { segmentSentence } from "../sentences/segments.ts";
import { Tap, useIsVocab } from "./Tap.tsx";
import { getSoundOn } from "../settings/useSoundPref.ts";
import { stopSentence } from "../sentences/playSentence.ts";

const TITLE = {
  fill: "Fill in the blank",
  order: "Put the words in order",
  translate: "Translate into Chinese",
};

export function ExerciseShell({
  position,
  total,
  type,
  retry,
  sentence,
  srcRef,
  result,
  onNext,
  onExit,
  onWordTap,
  autoPlayReveal = true,
  children,
}: {
  position: number;
  total: number;
  type: keyof typeof TITLE;
  retry: boolean;
  sentence: Sentence;
  srcRef: string;
  result: Result | null;
  onNext: () => void;
  onExit: () => void;
  onWordTap?: (word: string) => void;
  // False when the exercise already auto-played the sentence (translate
  // reference box), so the reveal doesn't play it twice.
  autoPlayReveal?: boolean;
  children: ReactNode;
}) {
  const revealRef = useRef<HTMLDivElement>(null);
  const isVocab = useIsVocab();
  // Tall exercises (word order) can push the reveal under the fixed Next
  // bar; bring it into view once answered.
  // Each new exercise starts at the top (route doesn't change between items).
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [position]);
  useEffect(() => {
    if (result) revealRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [result]);

  return (
    <div className="flex min-h-[70vh] flex-col space-y-5 pb-40">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-text-muted">
          <button
            onClick={() => {
              stopSentence();
              onExit();
            }}
            className="rounded-sm px-2 py-1 hover:bg-surface-raised hover:text-accent"
          >
            ← Exit
          </button>
          <span>
            {position} / {total}
            {retry ? " · retry" : ""}
          </span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-surface">
          <div
            className="h-full bg-accent transition-[width] duration-200"
            style={{ width: `${(position / total) * 100}%` }}
          />
        </div>
      </div>

      <h1 className="text-sm font-medium uppercase tracking-wide text-text-dim">
        {TITLE[type]}
      </h1>
      {children}

      {result ? (
        <div
          ref={revealRef}
          className="scroll-mb-32 space-y-1 rounded-lg border border-border bg-surface p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="zh text-xl text-text">
              {segmentSentence(sentence).map((seg, i) =>
                seg.kind === "token" ? (
                  <Tap key={i} word={seg.text} onWordTap={onWordTap} isVocab={isVocab} />
                ) : (
                  <span key={i}>{seg.text}</span>
                ),
              )}
            </p>
            <SentencePlayButton
              key={sentence.id}
              sentence={sentence}
              srcRef={srcRef}
              autoPlay={autoPlayReveal && getSoundOn("practiceAnswers")}
              className="h-9 w-9 shrink-0 rounded-full text-base"
            />
          </div>
          <p className="text-sm text-text-muted">{sentence.py}</p>
          <p className="text-sm text-text-dim">{sentence.en}</p>
        </div>
      ) : null}

      {result ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 backdrop-blur">
          <div
            className="mx-auto max-w-3xl px-4 pt-4"
            style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
          >
            <button
              onClick={() => {
                stopSentence(); // cut off any audio still playing
                onNext();
              }}
              className="w-full rounded-md border border-accent-border bg-accent-bg py-3 text-sm font-medium text-accent-fg"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

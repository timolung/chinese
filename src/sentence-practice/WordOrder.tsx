// Build the sentence from shuffled tiles; decoy tiles must be left out.
// Once checked, the sentence takes the place of the question. The right order
// grades itself (Next); otherwise what you built stays below it, with a bottom
// bar to self-grade, and a grade moves on.

import { useState, type ReactNode } from "react";
import { answerSound } from "../feedback/answerSound.ts";
import { HintButton, nextHint, glossIn, type HintLevel } from "./HintButton.tsx";
import { useDragReorder } from "./useDragReorder.ts";
import { autoSpeak } from "../speech/autoSpeak.ts";
import { isCorrectOrder } from "./grading.ts";
import type { ExerciseProps } from "./exerciseProps.ts";
import { useUnfamiliar } from "./useUnfamiliar.ts";
import { useReviewPrefs } from "../settings/useReviewPrefs.ts";
import { Annotated } from "./Annotated.tsx";
import { stopSentence } from "../sentences/playSentence.ts";
import { GradeBar } from "./GradeBar.tsx";
import { SentenceReveal } from "./SentenceReveal.tsx";
import type { Grade } from "./types.ts";
import { LiteralToggle } from "./LiteralToggle.tsx";
import { useLiteral } from "./useLiteral.ts";

export function WordOrder({
  item,
  sentence,
  result,
  onAnswer,
  srcRef,
  onWordTap,
  onNext,
  prompt,
  below,
}: ExerciseProps & {
  // Shown in place of the English: the line this sentence replies to, or its sound.
  prompt?: (done: boolean) => ReactNode;
  below?: ReactNode; // under Check, until it is checked
}) {
  const tiles = item.tiles!;
  const heard = item.type === "listen";
  const [placed, setPlaced] = useState<number[]>([]);
  // Checked and not the reference order: waiting for a self-grade.
  const [missed, setMissed] = useState(false);
  const done = missed || !!result;
  const used = new Set(placed);
  // Tap a placed tile to return it; drag it to reorder.
  const { container, tile, dragging } = useDragReorder(placed, setPlaced, (pos) =>
    setPlaced(placed.filter((_, p) => p !== pos)),
  );
  const literal = useLiteral(sentence.id);
  const unfamiliar = useUnfamiliar();
  const { wordHints } = useReviewPrefs();
  const [tapped, setTapped] = useState<HintLevel>(0);
  const hint: HintLevel = wordHints ? 2 : tapped;
  const hintCount = new Set(
    tiles.filter((t) => t.text !== item.word && unfamiliar(t.text)).map((t) => t.text),
  ).size;
  // Pinyin under any unfamiliar tile (decoys included, so a hint never
  // reveals which tiles are real), only while hints are on.
  // Fixed tile height, tall enough for a two-line gloss; a tile only gets
  // wider when its hint needs it.
  const label = (i: number) => {
    const t = tiles[i];
    const v = hint > 0 && t.text !== item.word ? unfamiliar(t.text) : null;
    return v ? (
      <Annotated fit pinyin={v.pinyin} gloss={hint === 2 ? glossIn(sentence, literal, v) : undefined}>
        {t.text}
      </Annotated>
    ) : (
      t.text
    );
  };

  function check() {
    const text = placed.map((i) => tiles[i].text);
    if (isCorrectOrder(text, sentence.tok)) {
      answerSound(true);
      onAnswer("correct");
      return;
    }
    // Another order may be fine too, so only a tile that doesn't belong is
    // surely wrong, unless the order was heard.
    if (heard || placed.some((i) => tiles[i].decoy)) answerSound(false);
    setMissed(true);
  }

  // Self-grade: record and move on in one tap.
  function grade(g: Grade) {
    const texts = placed.map((i) => tiles[i].text);
    const wrong = placed.filter((i) => tiles[i].decoy).map((i) => tiles[i].text);
    onAnswer(g, texts.includes(item.word) ? undefined : wrong.join("|"));
    stopSentence();
    onNext?.();
  }

  const tileCls =
    "zh inline-flex h-[4.75rem] items-center justify-center rounded-md border px-3 text-2xl transition-[colors,transform] disabled:cursor-default select-none [-webkit-touch-callout:none]";

  return (
    <div className="space-y-5">
      {prompt?.(done)}
      {done ? (
        <>
          <SentenceReveal
            sentence={sentence}
            srcRef={srcRef ?? ""}
            onWordTap={onWordTap}
            right={result?.grade === "correct"}
          />
          {prompt ? null : <LiteralToggle glosses={literal} />}
        </>
      ) : (
        <div className="flex items-start justify-between gap-3">
          {/* With decoys the meaning is needed to know which tiles belong. */}
          {prompt ? (
            <p className="text-base text-text-muted">
              Use {sentence.tok.length} of the {tiles.length} words.
            </p>
          ) : tiles.some((t) => t.decoy) ? (
            <div className="space-y-1">
              <p className="font-display text-xl text-text">{sentence.en}</p>
              <LiteralToggle glosses={literal} />
            </div>
          ) : (
            <p className="text-base text-text-muted">Use all the words.</p>
          )}
          {wordHints ? null : (
            <HintButton level={hint} count={hintCount} onCycle={() => setTapped(nextHint(tapped))} />
          )}
        </div>
      )}
      {/* Built right, it is the sentence above. */}
      {done && !missed ? null : (
        <div
          className={
            "flex min-h-[5.75rem] flex-wrap gap-2 rounded-lg border border-dashed p-2 " +
            (done ? "border-[var(--warn)]" : "border-border")
          }
          {...(done ? {} : container)}
        >
          {placed.map((i, pos) => (
            <button
              key={i}
              disabled={done}
              {...tile(pos)}
              data-tap="none"
              className={
                tileCls +
                " touch-none select-none [-webkit-touch-callout:none]" +
                (dragging === pos ? " scale-110 shadow-md" : "") +
                (done && tiles[i].decoy
                  ? " animate-wrong border-[var(--warn)]/60 text-[var(--warn)] line-through"
                  : " border-accent-border bg-accent-bg")
              }
            >
              {label(i)}
            </button>
          ))}
        </div>
      )}
      {done ? null : (
        <div className="flex flex-wrap gap-2">
          {tiles.map((t, i) => (
            <button
              key={i}
              disabled={used.has(i)}
              onClick={() => {
                setPlaced([...placed, i]);
                if (!heard) autoSpeak("sentenceWords", t.text); // or it could be matched by ear
              }}
              className={
                tileCls +
                (used.has(i)
                  ? " border-border text-transparent"
                  : " border-border bg-surface hover:border-accent-border")
              }
            >
              {label(i)}
            </button>
          ))}
        </div>
      )}
      {!done ? (
        <div>
          <button
            onClick={check}
            disabled={placed.length === 0}
            className="w-full rounded-md border border-accent-border bg-accent-bg py-2.5 text-sm font-medium text-accent-fg disabled:opacity-40"
          >
            Check
          </button>
          {below}
        </div>
      ) : null}
      {missed && !result ? <GradeBar onGrade={grade} /> : null}
    </div>
  );
}

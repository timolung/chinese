// Build the sentence from shuffled tiles; decoy tiles must be left out.

import { useState } from "react";
import { HintButton, nextHint, shortGloss, type HintLevel } from "./HintButton.tsx";
import { useDragReorder } from "./useDragReorder.ts";
import { autoSpeak } from "../speech/autoSpeak.ts";
import { isCorrectOrder } from "./grading.ts";
import type { ExerciseProps } from "./exerciseProps.ts";
import { useUnfamiliar } from "./useUnfamiliar.ts";

export function WordOrder({ item, sentence, result, onAnswer }: ExerciseProps) {
  const tiles = item.tiles!;
  const [placed, setPlaced] = useState<number[]>([]);
  const used = new Set(placed);
  // Tap a placed tile to return it; drag it to reorder.
  const { container, tile, dragging } = useDragReorder(placed, setPlaced, (pos) =>
    setPlaced(placed.filter((_, p) => p !== pos)),
  );
  const unfamiliar = useUnfamiliar();
  const [hint, setHint] = useState<HintLevel>(0);
  const hintCount = new Set(
    tiles.filter((t) => t.text !== item.word && unfamiliar(t.text)).map((t) => t.text),
  ).size;
  // Pinyin under any unfamiliar tile (decoys included, so a hint never
  // reveals which tiles are real), only while Hint is on.
  const label = (i: number) => {
    const t = tiles[i];
    const v = hint > 0 && t.text !== item.word ? unfamiliar(t.text) : null;
    return v ? (
      <span className="flex flex-col items-center leading-tight">
        {t.text}
        <span className="font-display text-[0.5em] opacity-60">{v.pinyin}</span>
        {hint === 2 ? (
          <span className="max-w-[8em] whitespace-normal text-center font-sans text-[0.45em] leading-tight opacity-60">
            {shortGloss(v)}
          </span>
        ) : null}
      </span>
    ) : (
      t.text
    );
  };

  function check() {
    const text = placed.map((i) => tiles[i].text);
    onAnswer(isCorrectOrder(text, sentence.tok) ? "correct" : "wrong");
  }

  const tileCls =
    "zh rounded-md border px-3 py-2 text-xl transition-[colors,transform] disabled:cursor-default select-none [-webkit-touch-callout:none]";

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        {/* With decoys the meaning is needed to know which tiles belong. */}
        {tiles.some((t) => t.decoy) ? (
          <p className="font-display text-lg text-text">{sentence.en}</p>
        ) : (
          <p className="text-sm text-text-muted">Use all the words.</p>
        )}
        <HintButton level={hint} count={hintCount} onCycle={() => setHint(nextHint(hint))} />
      </div>
      <div
        className={
          "flex min-h-[3.5rem] flex-wrap gap-2 rounded-lg border border-dashed p-2 " +
          (!result
            ? "border-border"
            : result.grade === "correct"
              ? "border-[var(--accent)]"
              : "border-[var(--warn)]")
        }
        {...(result ? {} : container)}
      >
        {placed.map((i, pos) => (
          <button
            key={i}
            disabled={!!result}
            {...tile(pos)}
            className={
              tileCls +
              " touch-none select-none [-webkit-touch-callout:none]" +
              (dragging === pos ? " scale-110 shadow-md" : "") +
              (result && tiles[i].decoy
                ? " border-[var(--warn)]/60 text-[var(--warn)] line-through"
                : " border-accent-border bg-accent-bg")
            }
          >
            {label(i)}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {tiles.map((t, i) => (
          <button
            key={i}
            disabled={used.has(i) || !!result}
            onClick={() => {
              setPlaced([...placed, i]);
              autoSpeak("sentenceWords", t.text);
            }}
            className={
              tileCls +
              (used.has(i)
                ? " border-border text-transparent"
                : result && t.decoy
                  ? " border-border text-text-dim line-through"
                  : " border-border bg-surface hover:border-accent-border")
            }
          >
            {label(i)}
          </button>
        ))}
      </div>
      {!result ? (
        <button
          onClick={check}
          disabled={placed.length === 0}
          className="w-full rounded-md border border-accent-border bg-accent-bg py-2.5 text-sm font-medium text-accent-fg disabled:opacity-40"
        >
          Check
        </button>
      ) : null}
    </div>
  );
}

// After the game: what was missed and what was right, with the time each took.

import { useState, type ReactNode } from "react";
import { Average } from "../games/Average.tsx";
import { NewHighScore } from "../games/NewHighScore.tsx";
import { seconds, totalMs } from "../games/scores.ts";
import { PandaCheer } from "../panda/PandaCheer.tsx";
import { BottomBar, PRIMARY_BUTTON, SECONDARY_BUTTON } from "../ui/BottomBar.tsx";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { WordPopupOverlay } from "../word-card/WordPopupOverlay.tsx";
import { isRight, meaningOf, type Answer } from "./game.ts";

export function Review({
  answers,
  won,
  newHigh,
  onAgain,
  onBack,
  title,
  buttons,
}: {
  answers: Answer[];
  won: boolean;
  newHigh: boolean;
  onAgain: () => void;
  onBack: () => void;
  title?: string; // these two when it was part of something else, such as a lesson
  buttons?: ReactNode;
}) {
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const right = answers.filter(isRight);
  const missed = answers.filter((a) => !isRight(a));

  const summary = (
    <>
      {won && newHigh && !title ? "You won: " : ""}
      {won ? `${right.length} words right, ${missed.length || "none"} missed, ` : ""}
      <Average ms={totalMs(answers)} right={right.length} />
    </>
  );

  const list = (title: string, items: Answer[]) =>
    items.length > 0 ? (
      <section className="space-y-2">
        <h2 className="text-sm font-medium text-text-muted">
          {title} · {items.length}
        </h2>
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {items.map((a, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => setPopup({ text: a.word.simplified, vocab_id: a.word.id })}
                data-tap="tint"
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-raised"
              >
                <span className="min-w-0 flex-1">
                  <span className="zh text-xl">{a.word.simplified}</span>{" "}
                  <span className="text-sm text-text-muted">{a.word.pinyin}</span>
                  <span className="block truncate text-sm text-text-muted">{meaningOf(a.word)}</span>
                  {isRight(a) ? null : (
                    <span className="block truncate text-sm text-[var(--warn)]">
                      {a.picked === null ? "Ran out of time" : `You picked: ${a.picked}`}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-sm tabular-nums text-text-muted">
                  {seconds(a.ms)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <div className="space-y-6">
      {newHigh ? (
        <NewHighScore score={right.length} won={won}>{summary}</NewHighScore>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
              {title ?? (won ? "You won" : `${right.length} ${right.length === 1 ? "word" : "words"} right`)}
            </h1>
            {right.length > 0 ? <p className="mt-2 text-sm text-text-muted">{summary}</p> : null}
          </div>
          {won ? <PandaCheer /> : null}
        </div>
      )}
      {list("Missed", missed)}
      {list("Right", right)}
      <BottomBar>
        {buttons ?? (
          <>
            <button type="button" onClick={onBack} className={SECONDARY_BUTTON}>
              Back
            </button>
            <button type="button" onClick={onAgain} className={PRIMARY_BUTTON}>
              Again
            </button>
          </>
        )}
      </BottomBar>
      <WordPopupOverlay token={popup} onClose={() => setPopup(null)} />
    </div>
  );
}

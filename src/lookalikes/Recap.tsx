// End of a round: first-try score and which characters got mixed up.

import { useState } from "react";
import { BottomBar, PRIMARY_BUTTON, SECONDARY_BUTTON } from "../ui/BottomBar.tsx";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { WordPopupOverlay } from "../word-card/WordPopupOverlay.tsx";
import type { Summary } from "./round.ts";

export function Recap({
  summary,
  onAgain,
  onDone,
}: {
  summary: Summary;
  onAgain: () => void;
  onDone: () => void;
}) {
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const { asked, firstTry, mixUps } = summary;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Round done
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          {firstTry} of {asked} right on the first try
        </p>
      </div>
      {mixUps.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-medium text-text-muted">Mixed up</h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {mixUps.map(({ word, answer, picked }) => (
              <li key={answer + picked}>
                <button
                  type="button"
                  onClick={() => setPopup({ text: word.simplified, vocab_id: word.id })}
                  className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-surface-raised"
                >
                  <span className="zh text-3xl">
                    {answer} <span className="text-text-dim">/</span> {picked}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm text-text-muted">
                    <span className="zh text-text">{word.simplified}</span>{" "}
                    {word.pinyin} · {word.english[0]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <BottomBar>
        <button type="button" onClick={onDone} className={SECONDARY_BUTTON}>
          Back
        </button>
        <button type="button" onClick={onAgain} className={PRIMARY_BUTTON}>
          Again
        </button>
      </BottomBar>
      <WordPopupOverlay token={popup} onClose={() => setPopup(null)} />
    </div>
  );
}

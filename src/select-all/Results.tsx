// End of a game: the rounds that went wrong, with what was right, then the count.

import { useState } from "react";
import { NewHighScore } from "../games/NewHighScore.tsx";
import { BottomBar, PRIMARY_BUTTON, SECONDARY_BUTTON } from "../ui/BottomBar.tsx";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { WordPopupOverlay } from "../word-card/WordPopupOverlay.tsx";
import { livesLeft, rightCount, type Answer } from "./game.ts";
import type { Round } from "./rounds.ts";

const TITLE: Record<Round["kind"], (target: string) => string> = {
  sound: (t) => `“${t}” words`,
  reading: (t) => `Ways to say ${t}`,
  meaning: (t) => `Similar in meaning to ${t}`,
  senses: (t) => `Meanings of ${t}`,
};
const FONT: Record<Round["kind"], string> = {
  sound: "zh text-xl",
  reading: "font-pinyin text-lg",
  meaning: "zh text-xl",
  senses: "text-base",
};

export function Results({
  answers,
  newHigh,
  onAgain,
  onDone,
}: {
  answers: Answer[];
  newHigh: boolean;
  onAgain: () => void;
  onDone: () => void;
}) {
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const right = rightCount(answers);
  const wrong = answers.filter((a) => !a.right);
  const won = livesLeft(answers) > 0;
  const summary = `${right} of ${answers.length} right`;
  return (
    <div className="space-y-6">
      {newHigh ? (
        <NewHighScore score={right} won={won}>
          {summary}
        </NewHighScore>
      ) : (
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
            {won ? "Nothing left to ask!" : "Out of lives"}
          </h1>
          <p className="mt-2 text-sm text-text-muted">{summary}</p>
        </div>
      )}
      {wrong.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-medium text-text-muted">To look at again · {wrong.length}</h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {wrong.map(({ round }) => (
              <li key={round.kind + round.target} className="space-y-1 px-4 py-3">
                <p className="text-sm text-text-muted">{TITLE[round.kind](round.target)}</p>
                <div className="flex flex-wrap gap-x-4">
                  {round.tiles
                    .filter((t) => t.right)
                    .map((t) => (
                      <button
                        key={t.main}
                        type="button"
                        onClick={() =>
                          setPopup({ text: t.id ? t.main : round.target, vocab_id: t.id ?? round.word.id })
                        }
                        className="min-h-11 text-left"
                      >
                        <span className={FONT[round.kind]}>{t.main}</span>{" "}
                        <span className="text-xs text-text-muted">{t.sub}</span>
                      </button>
                    ))}
                </div>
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

// End of a round: the characters that got mixed up, side by side, then the ones
// that were right.

import { useState } from "react";
import { Average } from "../games/Average.tsx";
import { NewHighScore } from "../games/NewHighScore.tsx";
import { PandaCheer } from "../panda/PandaCheer.tsx";
import { BottomBar, PRIMARY_BUTTON, SECONDARY_BUTTON } from "../ui/BottomBar.tsx";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { WordPopupOverlay } from "../word-card/WordPopupOverlay.tsx";
import { CharacterRow } from "./CharacterRow.tsx";
import { Compare } from "./Compare.tsx";
import { isRight, livesLeft, mixUpsIn, msLeft, msTaken, type Deck, type Round } from "./round.ts";

export function Recap({
  round,
  deck,
  newHigh,
  onAgain,
  onDone,
}: {
  round: Round;
  deck: Deck;
  newHigh: boolean;
  onAgain: () => void;
  onDone: () => void;
}) {
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const right = round.answers.filter(isRight);
  const secondsLeft = round.timeUp ? 0 : Math.max(0, Math.floor(msLeft(round) / 1000));
  const mixUps = mixUpsIn(round);
  const won = livesLeft(round) > 0 && right.length > 0;
  const summary = (
    <>
      {right.length} right
      {secondsLeft > 0 ? `, with ${secondsLeft} ${secondsLeft === 1 ? "second" : "seconds"} left` : ""}
      {right.length > 0 ? ", " : ""}
      <Average ms={msTaken(round)} right={right.length} />
    </>
  );
  return (
    <div className="space-y-6">
      {newHigh ? (
        <NewHighScore score={right.length} won={won}>{summary}</NewHighScore>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
              {livesLeft(round) === 0 ? "Out of lives" : right.length === round.goal ? "All of them!" : "Time's up"}
            </h1>
            <p className="mt-2 text-sm text-text-muted">{summary}</p>
          </div>
          {won ? <PandaCheer /> : null}
        </div>
      )}
      {mixUps.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-medium text-text-muted">Mixed up · {mixUps.length}</h2>
          {mixUps.map((mixUp) => (
            <Compare
              key={mixUp.question.answer + mixUp.picked}
              mixUp={mixUp}
              deck={deck}
              onOpen={setPopup}
            />
          ))}
        </section>
      ) : null}
      {right.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-medium text-text-muted">Right · {right.length}</h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {right.map(({ question: { answer, word } }) => (
              <CharacterRow
                key={word.id}
                char={answer}
                example={word}
                color="text-text"
                deck={deck}
                onOpen={setPopup}
              />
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

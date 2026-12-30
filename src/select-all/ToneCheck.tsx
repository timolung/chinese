// "Which tone?" One row per syllable, each tone written on the syllable itself.
// The last row picked shows the answer; until then a pick can be changed. Then
// the word opens its card.

import { useState } from "react";
import { shortMeaning } from "../games/meaning.ts";
import type { Vocab } from "../data/types.ts";
import { SpeakButton } from "../speech/SpeakButton.tsx";
import { PRIMARY_BUTTON } from "../ui/BottomBar.tsx";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { WordPopupOverlay } from "../word-card/WordPopupOverlay.tsx";
import { ActionBelow } from "./ActionBelow.tsx";
import { QuestionWord } from "./QuestionWord.tsx";
import { toneOf, withTone } from "./pinyin.ts";

const TONES = [1, 2, 3, 4, 5];
const NAMES = ["", "1st", "2nd", "3rd", "4th", "none"];

export function ToneCheck({
  word,
  syllables,
  onAnswer,
  onNext,
}: {
  word: Vocab;
  syllables: string[];
  onAnswer: (right: boolean) => void;
  onNext: () => void;
}) {
  const chars = [...word.simplified];
  // The r of 一点儿 has no tone of its own.
  const asked = syllables.flatMap((s, i) => (s === "r" ? [] : [i]));
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const checked = asked.every((i) => picks[i]);

  const pick = (i: number, tone: number) => {
    if (checked) return;
    const next = { ...picks, [i]: tone };
    setPicks(next);
    if (asked.every((n) => next[n])) onAnswer(asked.every((n) => next[n] === toneOf(syllables[n])));
  };

  return (
    <ActionBelow
      action={
        // There from the start, so nothing moves.
        <button
          type="button"
          disabled={!checked}
          onClick={onNext}
          className={PRIMARY_BUTTON + " disabled:opacity-40"}
        >
          Next
        </button>
      }
    >
      <div className="flex items-center gap-3">
        <p className="zh text-5xl text-text">
          <QuestionWord
            onOpen={checked ? () => setPopup({ text: word.simplified, vocab_id: word.id }) : undefined}
          >
            {word.simplified}
          </QuestionWord>
        </p>
        <SpeakButton text={word.simplified} size="lg" />
      </div>
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-medium tracking-tight">
          {asked.length > 1 ? "Which tones?" : "Which tone?"}
        </h1>
        <p className="text-sm text-text-muted">{shortMeaning(word.english, word.simplified)}</p>
      </div>
      {asked.map((i) => {
        const right = toneOf(syllables[i]);
        return (
          <div key={i} role="group" aria-label={`Tone of ${chars[i]}`} className="space-y-1.5">
            {asked.length > 1 ? <p className="zh text-sm text-text-muted">{chars[i]}</p> : null}
            <div className="grid grid-cols-5 gap-2">
              {TONES.map((tone) => {
                const on = picks[i] === tone;
                const look = !checked
                  ? on
                    ? "border-accent bg-accent-bg text-accent-fg"
                    : "border-border bg-surface text-text"
                  : tone === right
                    ? "border-accent bg-accent-bg text-accent-fg"
                    : on
                      ? "border-[var(--warn)] bg-surface text-[var(--warn)]"
                      : "border-border bg-surface text-text-dim";
                return (
                  <button
                    key={tone}
                    type="button"
                    aria-pressed={on}
                    onClick={() => pick(i, tone)}
                    className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-md border transition-colors ${look}`}
                  >
                    <span className={"font-pinyin " + (syllables[i].length > 4 ? "text-sm" : "text-lg")}>
                      {withTone(syllables[i], tone)}
                    </span>
                    <span className="text-[11px] opacity-(--faded)">{NAMES[tone]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <WordPopupOverlay token={popup} onClose={() => setPopup(null)} />
    </ActionBelow>
  );
}

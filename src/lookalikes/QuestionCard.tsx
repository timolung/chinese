// One question and its choices. Answering in Chinese: the word's sound and
// meaning with a gap for the character. In English: the character alone, its
// sound shown once answered. The choices stay put once answered, with the
// comparison below.

import { SpeakButton } from "../speech/SpeakButton.tsx";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import type { Deck, Question } from "./round.ts";

export function QuestionCard({
  question,
  picked,
  meaning,
  pinyin,
  onPick,
  onOpen,
}: {
  question: Question;
  picked: string | null;
  meaning: Deck["meaning"]; // set when answering in English
  pinyin: string; // of the character alone
  onPick: (choice: string) => void;
  onOpen: (token: WordPopupToken) => void; // the word, once answered
}) {
  const { word, answer, choices } = question;
  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-lg border border-border bg-surface p-5 text-center">
        {meaning ? (
          <>
            <p className={`zh text-7xl leading-none ${picked ? "text-accent" : ""}`}>{answer}</p>
            <div
              className={`flex items-center justify-center gap-2 ${picked ? "" : "invisible"}`}
            >
              <p className="font-display text-xl">{pinyin}</p>
              <SpeakButton text={answer} size="md" label="Hear the character" />
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={picked === null}
              onClick={() => onOpen({ text: word.simplified, vocab_id: word.id })}
              className="zh mx-auto flex justify-center gap-1 text-5xl leading-none"
            >
              {[...word.simplified].map((c, i) =>
                c !== answer ? (
                  <span key={i}>{c}</span>
                ) : picked ? (
                  <span key={i} className="text-accent">{c}</span>
                ) : (
                  <span
                    key={i}
                    role="img"
                    aria-label="missing character"
                    className="inline-block h-[1em] w-[1em] rounded-md border-2 border-dashed border-text-dim"
                  />
                ),
              )}
            </button>
            <div className="flex items-center justify-center gap-2">
              <p className="font-display text-xl">{word.pinyin}</p>
              <SpeakButton text={word.simplified} size="md" label="Hear the word" />
            </div>
            <p className="text-sm text-text-muted">{word.english.slice(0, 3).join("; ")}</p>
          </>
        )}
      </div>

      <div
        className={`grid gap-2 ${choices.length === 3 && !meaning ? "grid-cols-3" : "grid-cols-2"}`}
      >
        {choices.map((c) => (
          <button
            key={c}
            type="button"
            disabled={picked !== null}
            onClick={() => onPick(c)}
            className={
              "touch-manipulation rounded-lg border leading-tight transition-colors " +
              (meaning ? "min-h-16 px-3 py-2 text-sm " : "zh py-4 text-5xl ") +
              (picked === null
                ? "border-border bg-surface hover:border-accent-border hover:text-accent"
                : c === answer
                  ? "border-accent bg-accent-bg text-accent-fg"
                  : c === picked
                    ? "border-[var(--warn)] bg-[var(--warn)]/15 text-[var(--warn)]"
                    : "border-border bg-surface opacity-40")
            }
          >
            {meaning ? meaning(c)?.label : c}
          </button>
        ))}
      </div>
    </div>
  );
}

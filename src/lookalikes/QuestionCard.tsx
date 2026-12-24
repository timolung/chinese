// One question and its choices. Answering in Chinese: the word's sound and
// meaning with a gap for the character. In English: the character alone, its
// sound shown once answered. After a miss, every choice gets its sound and
// meaning; there is always room for them, so nothing moves.

import { useCharBreakdown } from "../breakdown-drilldown/useCharBreakdown.ts";
import { SpeakButton } from "../speech/SpeakButton.tsx";
import type { Deck, Question } from "./round.ts";

export function QuestionCard({
  question,
  picked,
  meaning,
  onPick,
}: {
  question: Question;
  picked: string | null;
  meaning: Deck["meaning"]; // set when answering in English
  onPick: (choice: string) => void;
}) {
  const { word, answer, choices } = question;
  const { lookup } = useCharBreakdown();
  const missed = picked !== null && picked !== answer;
  // The right character as this word reads it, the others on their own.
  const about = (c: string) => lookup(c, c === answer && !meaning ? word.simplified : c);
  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-lg border border-border bg-surface p-5 text-center">
        {meaning ? (
          <>
            <p className={`zh text-7xl leading-none ${picked ? "text-accent" : ""}`}>{answer}</p>
            <div
              className={`flex items-center justify-center gap-2 ${picked ? "" : "invisible"}`}
            >
              <p className="font-display text-xl">{about(answer)?.pinyin}</p>
              <SpeakButton text={answer} size="md" label="Hear the character" />
            </div>
          </>
        ) : (
          <>
            <p className="zh flex justify-center gap-1 text-5xl leading-none">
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
            </p>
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
              "touch-manipulation rounded-lg border px-2 py-2 leading-tight transition-colors " +
              (picked === null
                ? "border-border bg-surface hover:border-accent-border hover:text-accent"
                : c === answer
                  ? "border-accent bg-accent-bg text-accent-fg"
                  : c === picked
                    ? "border-[var(--warn)] bg-[var(--warn)]/15 text-[var(--warn)]"
                    : `border-border bg-surface ${missed ? "" : "opacity-40"}`)
            }
          >
            <span className="block h-6 truncate font-display text-base">
              {missed ? (
                <>
                  {meaning ? <span className="zh mr-1.5">{c}</span> : null}
                  {about(c)?.pinyin}
                </>
              ) : null}
            </span>
            {meaning ? (
              <span className="flex min-h-12 items-center justify-center text-sm">
                {meaning(c)?.label}
              </span>
            ) : (
              <>
                <span className="zh block text-5xl leading-tight">{c}</span>
                <span className="mt-1 line-clamp-2 h-8 text-xs leading-4">
                  {missed ? about(c)?.gloss : null}
                </span>
              </>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

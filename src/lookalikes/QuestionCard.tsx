// One question and its choices. Answering in Chinese: the word's sound and
// meaning with a gap for the character. In English: the character alone, its
// sound shown once answered. After a miss, every choice gets its sound and
// meaning. There is always room for them, or they go above a centered answer, so
// nothing moves.

import { useCharBreakdown } from "../breakdown-drilldown/useCharBreakdown.ts";
import type { Earned } from "../games/earned.ts";
import { PrizeLabel, shineOf, Sparks } from "../games/Shine.tsx";
import type { Deck, Question } from "./round.ts";

const LONG = 16; // letters in a meaning; more would need three lines on a small phone

export function QuestionCard({
  question,
  picked,
  prize,
  meaning,
  onPick,
}: {
  question: Question;
  picked: string | null;
  prize: Earned | null; // for a right answer; null once answered
  meaning: Deck["meaning"]; // set when answering in English
  onPick: (choice: string, button: Element) => void;
}) {
  const { word, answer, choices } = question;
  const { lookup } = useCharBreakdown();
  const missed = picked !== null && picked !== answer;
  const metal = prize ? "metal" : "";
  // The right character as this word reads it, the others on their own.
  const about = (c: string) => lookup(c, c === answer && !meaning ? word.simplified : c);
  const label = (c: string) => meaning?.(c)?.label ?? "";
  return (
    <div className="space-y-5">
      <div
        className={
          "relative space-y-3 rounded-lg border bg-surface p-5 text-center " +
          (picked === null
            ? `border-border ${shineOf(prize)}`
            : missed
              ? "animate-wrong border-[var(--warn)]"
              : "border-accent")
        }
      >
        {prize ? (
          <>
            <Sparks />
            <PrizeLabel prize={prize} />
          </>
        ) : null}
        {meaning ? (
          <>
            <p className={`zh text-7xl leading-none ${picked ? "text-accent" : ""}`}>
              <span className={`mx-auto block w-fit ${metal}`}>{answer}</span>
            </p>
            <p className={`h-7 font-display text-xl ${picked ? "" : "invisible"}`}>
              {about(answer)?.pinyin}
            </p>
          </>
        ) : (
          <>
            <p className="zh text-5xl leading-none">
              <span className={`mx-auto flex w-fit gap-1 ${metal}`}>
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
              </span>
            </p>
            <p className="font-display text-xl">{word.pinyin}</p>
            <p className="text-sm">{word.english.slice(0, 3).join("; ")}</p>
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
            onClick={(e) => onPick(c, e.currentTarget)}
            className={
              "touch-manipulation rounded-lg border px-2 py-2 leading-tight transition-colors " +
              (meaning ? "relative h-28 " : "") +
              (picked === null
                ? "border-border bg-surface hover:border-accent-border hover:text-accent"
                : c === answer
                  ? `border-accent bg-accent-bg text-accent-fg ${missed ? "" : "animate-right"}`
                  : c === picked
                    ? "animate-wrong border-[var(--warn)] bg-[var(--warn)]/15 text-[var(--warn)]"
                    : `border-border bg-surface ${missed ? "" : "opacity-40"}`)
            }
          >
            <span
              className={`block h-6 truncate font-display text-base ${meaning ? "absolute inset-x-2 top-1.5" : ""}`}
            >
              {missed ? (
                <>
                  {meaning ? <span className="zh mr-1.5">{c}</span> : null}
                  {about(c)?.pinyin}
                </>
              ) : null}
            </span>
            {meaning ? (
              <span className={`text-balance leading-tight ${label(c).length > LONG ? "text-base" : "text-xl"}`}>
                {label(c)}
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

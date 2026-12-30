// Fill the gap with a character or its English meaning.
// After a miss, show each choice's sound and meaning without moving it.

import { useCharBreakdown } from "../breakdown-drilldown/useCharBreakdown.ts";
import { shortMeaning } from "../games/meaning.ts";
import type { Earned } from "../games/earned.ts";
import { PrizeLabel, shineOf, shineOfRight, Sparks } from "../games/Shine.tsx";
import { Streak } from "../games/streak/Streak.tsx";
import type { Deck, Question } from "./round.ts";

const LONG = 16; // letters in a meaning; more would need three lines on a small phone

export function QuestionCard({
  question,
  picked,
  prize,
  row,
  meaning,
  onPick,
}: {
  question: Question;
  picked: string | null;
  prize: Earned | null; // for a right answer, or won by it
  row: number; // right in a row
  meaning: Deck["meaning"]; // set when answering in English
  onPick: (choice: string, button: Element) => void;
}) {
  const { word, answer, choices } = question;
  const { lookup } = useCharBreakdown();
  const missed = picked !== null && picked !== answer;
  const shine = picked === null ? shineOf(prize) : missed ? "" : shineOfRight(prize, row);
  // The right character as this word reads it, the others on their own.
  const context = (c: string) => c === answer ? word.simplified : c;
  const about = (c: string) => lookup(c, context(c));
  const label = (c: string) => meaning?.(c, context(c))?.label ?? shortMeaning(word.english, word.simplified);
  return (
    <div className="space-y-5 [@media(max-height:640px)]:space-y-3">
      <div className="relative">
        <div
          className={
            "relative space-y-3 rounded-lg border bg-surface p-5 text-center [@media(max-height:640px)]:space-y-2 [@media(max-height:640px)]:p-3 " +
            (picked === null
              ? `border-border ${shine}`
              : missed
                ? "animate-wrong border-[var(--warn)]"
                : `border-accent ${shine}`)
          }
        >
          {prize && picked ? <Sparks /> : null}
          <p className="zh text-5xl leading-none">
            <span className={`mx-auto flex w-fit gap-1 ${shine && "metal"}`}>
              {[...word.simplified].map((c, i) =>
                c !== answer ? (
                  <span key={i}>{c}</span>
                ) : picked ? (
                  <span key={i} className={shine ? "" : "text-accent"}>{c}</span>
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
          <p className="font-pinyin text-xl">{word.pinyin}</p>
          {meaning ? (
            <p className="h-5 truncate text-sm text-text-muted">
              {picked ? shortMeaning(word.english, word.simplified) : null}
            </p>
          ) : (
            <p className="text-sm">{word.english.slice(0, 3).join("; ")}</p>
          )}
        </div>
        <Streak row={row} />
        {prize && !picked ? <PrizeLabel prize={prize} /> : null}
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
              (meaning ? "relative h-28 [@media(max-height:640px)]:h-24 " : "") +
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
              className={`block h-6 truncate font-pinyin text-base ${meaning ? "absolute inset-x-2 top-1.5" : ""}`}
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
                <span className="zh block text-5xl leading-tight [@media(max-height:640px)]:text-4xl">{c}</span>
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

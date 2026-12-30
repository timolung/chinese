// One Select all round: tap every tile that fits, Check, see which did, Next.
// Used by the game and by lessons, inside a .session-viewport that is a flex
// column. No tile changes size when it is checked: there is room for the line it
// shows then, and what went wrong takes the place of the line under the title.

import { useState } from "react";
import { shortMeaning } from "../games/meaning.ts";
import { PRIMARY_BUTTON } from "../ui/BottomBar.tsx";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { WordPopupOverlay } from "../word-card/WordPopupOverlay.tsx";
import { ActionBelow } from "./ActionBelow.tsx";
import { isRight, type Round, type Tile } from "./rounds.ts";

type Look = "open" | "picked" | "right" | "missed" | "wrong" | "rest";
const LOOK: Record<Look, string> = {
  open: "border-border bg-surface text-text",
  picked: "border-accent bg-accent-bg text-accent-fg",
  right: "border-accent bg-accent-bg text-accent-fg",
  missed: "border-dashed border-highlight bg-highlight-bg text-highlight",
  wrong: "border-[var(--warn)] bg-surface text-[var(--warn)]",
  rest: "border-border bg-surface text-text-dim",
};

function lookOf(tile: Tile, picked: boolean, checked: boolean): Look {
  if (!checked) return picked ? "picked" : "open";
  if (tile.right) return picked ? "right" : "missed";
  return picked ? "wrong" : "rest";
}

export function RoundView({
  round,
  onCheck,
  onNext,
}: {
  round: Round;
  onCheck: (right: boolean) => void;
  onNext: () => void;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [checked, setChecked] = useState(false);
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const words = round.kind !== "reading";
  const uses = round.tiles.filter((t) => t.right && t.use);

  const openWord = () => setPopup({ text: round.word.simplified, vocab_id: round.word.id });

  const tap = (tile: Tile) => {
    if (checked) {
      if (tile.id) setPopup({ text: tile.main, vocab_id: tile.id });
      else openWord(); // a reading: the word it is of
      return;
    }
    const next = new Set(picked);
    if (!next.delete(tile.main)) next.add(tile.main);
    setPicked(next);
  };

  return (
    <ActionBelow
      action={
        checked ? (
          <button type="button" onClick={onNext} className={PRIMARY_BUTTON}>
            Next
          </button>
        ) : (
          <button
            type="button"
            disabled={picked.size === 0}
            onClick={() => {
              setChecked(true);
              onCheck(isRight(round, picked));
            }}
            className={PRIMARY_BUTTON + " disabled:opacity-40"}
          >
            Check
          </button>
        )
      }
    >
      <Prompt
        round={round}
        verdict={checked ? verdict(round, picked) : null}
        onOpen={checked ? openWord : undefined}
      />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {round.tiles.map((tile) => {
          const on = picked.has(tile.main);
          const look = lookOf(tile, on, checked);
          return (
            <button
              key={tile.main}
              type="button"
              aria-pressed={on}
              data-result={checked ? look : undefined}
              onClick={() => tap(tile)}
              className={`flex min-h-16 min-w-0 flex-col items-center justify-center rounded-md border px-2 py-1 transition-colors ${LOOK[look]}`}
            >
              <span className={words ? "zh text-2xl" : "font-pinyin text-xl"}>{tile.main}</span>
              {checked && tile.sub ? <span className="line-clamp-1 text-xs">{tile.sub}</span> : null}
            </button>
          );
        })}
      </div>
      {checked && round.kind === "meaning" ? (
        <ul className="space-y-1 text-sm text-text-muted">
          {[{ main: round.target, use: round.use }, ...uses].map((t) => (
            <li key={t.main}>
              <span className="zh text-text">{t.main}</span> {t.use}
            </li>
          ))}
        </ul>
      ) : null}
      <WordPopupOverlay token={popup} onClose={() => setPopup(null)} />
    </ActionBelow>
  );
}

function Prompt({
  round: { kind, target, word },
  verdict,
  onOpen,
}: {
  round: Round;
  verdict: string | null; // when something was missed or wrong
  onOpen?: () => void; // the word's card, once checked: it has the answer
}) {
  // The padding makes it easier to tap without moving the line.
  const zh = (
    <button
      type="button"
      data-tap="tint"
      disabled={!onOpen}
      onClick={onOpen}
      className="zh -mx-2 -my-1.5 whitespace-nowrap rounded-sm px-2 py-1.5"
    >
      {target}
    </button>
  );
  const gloss = shortMeaning(word.english, word.simplified);
  return (
    <div className="space-y-1">
      <h1 className="font-display text-2xl font-medium leading-snug tracking-tight">
        {kind === "sound" ? <>Tap every “{target}” word</> : null}
        {kind === "reading" ? <>Tap every way to say {zh}</> : null}
        {kind === "meaning" ? <>Tap every word similar in meaning to {zh}</> : null}
      </h1>
      <p role="status" className="text-sm text-text-muted">
        {verdict ??
          { sound: "Any tone.", reading: "It has more than one.", meaning: `${word.pinyin} · ${gloss}` }[kind]}
      </p>
    </div>
  );
}

function verdict(round: Round, picked: Set<string>): string | null {
  const missed = round.tiles.filter((t) => t.right && !picked.has(t.main)).length;
  const wrong = round.tiles.filter((t) => !t.right && picked.has(t.main)).length;
  if (!missed && !wrong) return null; // the tiles say it
  return [
    missed ? `You missed ${missed}, with the dashed line.` : "",
    wrong ? `${wrong} ${wrong === 1 ? "doesn't" : "don't"} fit.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

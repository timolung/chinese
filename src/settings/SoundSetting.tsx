// Settings section: sound effects, and one auto-play toggle per context.

import { tapSound } from "../tap/press.ts";
import { setSoundOn, useSoundPrefs, type SoundKind } from "./useSoundPref.ts";

const ROWS: Array<[SoundKind, string, string]> = [
  ["effects", "Sound effects", "A short sound for right and wrong answers in games, lessons and sentence practice."],
  ["taps", "Tap sounds", "A soft drop when you open something, a tick for tabs and switches."],
  ["sentenceWords", "Sentence words", "Say a word when you tap it in a sentence or place a word-order tile."],
  ["practiceAnswers", "Practice answers", "Play the sentence when a practice answer is shown."],
  ["flashcards", "Flashcards", "Say the word when you flip a card."],
  ["stories", "Stories", "Say a word when you tap it while reading."],
  ["library", "Dictionary", "Say a word when you open it from the Dictionary."],
];

export function SoundSetting() {
  const prefs = useSoundPrefs();
  return (
    <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <h2 className="text-sm font-medium text-text">Autoplay audio</h2>
      {ROWS.map(([kind, title, desc]) => {
        const on = prefs[kind];
        return (
          <div key={kind} className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm text-text">{title}</p>
              <p className="text-xs text-text-muted">{desc}</p>
            </div>
            <button
              type="button"
              role="switch"
              data-sound="pick"
              aria-checked={on}
              aria-label={`Toggle sound: ${title}`}
              onClick={() => {
                setSoundOn(kind, !on);
                if (kind === "taps" && !on) tapSound("on"); // to hear what it does
              }}
              className={
                "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 " +
                (on ? "border-accent-border bg-accent-bg" : "border-border bg-surface-raised")
              }
            >
              <span
                className={
                  "inline-block h-4 w-4 transform rounded-full transition-transform duration-150 " +
                  (on ? "translate-x-6 bg-accent" : "translate-x-1 bg-text-muted")
                }
              />
            </button>
          </div>
        );
      })}
    </section>
  );
}

// Settings section: front-of-card hints toggle for flashcard review.

import { setShowFrontHints, useReviewPrefs } from "./useReviewPrefs.ts";

export function FrontHintsSetting() {
  const { showFrontHints } = useReviewPrefs();
  return (
    <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <h2 className="text-sm font-medium text-text">Review</h2>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm text-text">Front-of-card hints</p>
          <p className="text-xs text-text-muted">
            Show a sound button and a pinyin peek on the card before you
            flip it. Turn off for a bare character.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          data-sound="pick"
          aria-checked={showFrontHints}
          aria-label="Toggle front-of-card hints"
          onClick={() => setShowFrontHints(!showFrontHints)}
          className={
            "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 " +
            (showFrontHints
              ? "border-accent-border bg-accent-bg"
              : "border-border bg-surface-raised")
          }
        >
          <span
            className={
              "inline-block h-4 w-4 transform rounded-full transition-transform duration-150 " +
              (showFrontHints ? "translate-x-6 bg-accent" : "translate-x-1 bg-text-muted")
            }
          />
        </button>
      </div>
    </section>
  );
}

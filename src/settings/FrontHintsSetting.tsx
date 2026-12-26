// Settings section: front-of-card hints toggle for flashcard review.

import { SettingRow } from "./SettingRow.tsx";
import { setShowFrontHints, useReviewPrefs } from "./useReviewPrefs.ts";

export function FrontHintsSetting() {
  const { showFrontHints } = useReviewPrefs();
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <SettingRow
        title="Front-of-card hints"
        desc="Show a sound button and a pinyin peek on the card before you flip it."
        on={showFrontHints}
        onChange={setShowFrontHints}
      />
    </section>
  );
}

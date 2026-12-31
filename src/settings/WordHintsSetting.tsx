// Settings section: hints on new words in sentence exercises.

import { SettingRow } from "./SettingRow.tsx";
import { setWordHints, useReviewPrefs } from "./useReviewPrefs.ts";

export function WordHintsSetting() {
  const { wordHints } = useReviewPrefs();
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <SettingRow
        title="Show hints on new words"
        desc="Pinyin and a short meaning, on the answers of sentence exercises. Turned off, a Hint button shows them. Words in the sentence open when tapped."
        on={wordHints}
        onChange={setWordHints}
      />
    </section>
  );
}

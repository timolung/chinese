// Settings section: hints on new words in sentence exercises.

import { SettingRow } from "./SettingRow.tsx";
import { setWordHints, useReviewPrefs } from "./useReviewPrefs.ts";

export function WordHintsSetting() {
  const { wordHints } = useReviewPrefs();
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <SettingRow
        title="Pinyin and English on new words"
        desc="In sentence exercises. Turned off, a Hint button shows them."
        on={wordHints}
        onChange={setWordHints}
      />
    </section>
  );
}

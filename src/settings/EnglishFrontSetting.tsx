// Settings section: which side of a flashcard is the front in Review.

import { SettingRow } from "./SettingRow.tsx";
import { setEnglishFront, useReviewPrefs } from "./useReviewPrefs.ts";

export function EnglishFrontSetting() {
  const { englishFront } = useReviewPrefs();
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <SettingRow
        title="English on the front"
        desc="Flashcards in Review show the English, and you recall the Chinese. New words still start with the Chinese."
        on={englishFront}
        onChange={setEnglishFront}
      />
    </section>
  );
}

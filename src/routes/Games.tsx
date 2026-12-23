// Learn → Games tab: quick drills that never change the flashcard schedule.

import { AnswerInBar } from "../games/answerIn.tsx";
import { FilterBar } from "../games/FilterBar.tsx";
import { SoundBar } from "../games/sound.tsx";
import { useGameFilter } from "../games/useGameFilter.ts";
import { LookalikeTile } from "../lookalikes/LookalikeTile.tsx";
import { TimedTile } from "../timed/TimedTile.tsx";
import { ReviewTabs } from "../ui/ReviewTabs.tsx";

export function Games() {
  const { filter, setFilter, words } = useGameFilter();
  return (
    <div className="space-y-6">
      <ReviewTabs />
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Games
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Quick practice that doesn't change your flashcard schedule.
        </p>
      </div>
      <FilterBar filter={filter} count={words.length} onChange={setFilter} />
      <AnswerInBar />
      <SoundBar />
      <section className="grid gap-3 sm:grid-cols-2">
        <LookalikeTile words={words} />
        <TimedTile words={words} />
      </section>
    </div>
  );
}

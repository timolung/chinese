// Learn → Games tab: quick drills that never change the flashcard schedule.

import { AnswerInBar } from "../games/answerIn.tsx";
import { FilterBar } from "../games/FilterBar.tsx";
import { SoundBar } from "../games/sound.tsx";
import { useGameFilter } from "../games/useGameFilter.ts";
import { GamesLeaderboards } from "../leaderboard/GamesLeaderboards.tsx";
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
      <section className="grid auto-rows-fr gap-3 sm:grid-cols-2">
        <TimedTile words={words} />
        <LookalikeTile words={words} />
      </section>
      <GamesLeaderboards />
    </div>
  );
}

// The gallery's list of story cards, under one heading per group.

import type { ReactNode } from "react";
import { StoryCard } from "./StoryCard.tsx";
import { StoryCardMenu } from "./StoryCardMenu.tsx";
import type { Place } from "./storyPlaces.ts";
import { firstOf, type StoryGroup } from "./groupStories.ts";
import { useBatches } from "./useBatches.ts";

export function StoryGroups({
  groups,
  isRead,
  places,
  badgeFor,
}: {
  groups: StoryGroup[];
  isRead: (id: string) => boolean;
  places: Map<string, Place>;
  badgeFor: (id: string) => ReactNode;
}) {
  const { limit, endRef } = useBatches(groups.reduce((n, g) => n + g.entries.length, 0));
  const list = firstOf(groups, limit).map((g) => (
    <section key={g.key} className="space-y-2">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="truncate font-display text-base font-medium text-text">
          {g.title}
          {g.subtitle ? (
            <span className="ml-2 text-xs text-text-dim">{g.subtitle}</span>
          ) : null}
        </h2>
        <span className="shrink-0 text-xs text-text-dim">{g.note}</span>
      </header>
      <ul className="grid gap-2 sm:grid-cols-2">
        {g.entries.map((e) => (
          <li key={e.id} className="min-w-0">
            <StoryCardMenu storyId={e.id} read={isRead(e.id)} hasPlace={places.has(e.id)}>
              <StoryCard entry={e} read={isRead(e.id)} badge={badgeFor(e.id)} />
            </StoryCardMenu>
          </li>
        ))}
      </ul>
    </section>
  ));
  return (
    <>
      {list}
      <div ref={endRef} />
    </>
  );
}

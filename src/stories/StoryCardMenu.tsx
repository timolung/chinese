// Kebab-style menu for story cards that are read or part-way through.
// Shows a small "⋯" button in the corner; opens a menu to see the summary,
// mark unread, or go back to the first part. Wrapping the StoryCard
// (a <Link>) in a parent div with a floating button avoids any gesture
// conflict with navigation.

import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { resetPlace } from "./readingRow.ts";
import { useStoriesRead } from "./useStoriesRead.ts";

type Props = {
  storyId: string;
  read: boolean;
  hasPlace: boolean; // a part of a long story is saved
  children: ReactNode;
};

export function StoryCardMenu({ storyId, read, hasPlace, children }: Props) {
  const { markUnread } = useStoriesRead();
  const [open, setOpen] = useState(false);

  if (!read && !hasPlace) return <>{children}</>;

  return (
    <div className="relative">
      {children}
      <button
        type="button"
        aria-label="Story options"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="absolute right-1.5 top-1.5 z-10 rounded-sm px-1.5 py-0.5 text-sm text-text-muted transition-colors hover:bg-surface-raised hover:text-accent"
      >
        ⋯
      </button>
      {open ? (
        <>
          <div
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
            }}
            className="fixed inset-0 z-40"
          />
          <div className="rise absolute right-1.5 top-8 z-50 overflow-hidden rounded-md border border-border bg-surface text-sm shadow-md">
            {read ? (
              <>
                <Link
                  to={`/stories/${storyId}/summary`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                  }}
                  data-tap="tint"
                  className="block whitespace-nowrap px-3 py-2 text-left text-text transition-colors hover:bg-surface-raised hover:text-accent"
                >
                  View summary
                </Link>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    markUnread(storyId);
                    setOpen(false);
                  }}
                  data-tap="tint"
                  className="block w-full whitespace-nowrap px-3 py-2 text-left text-text transition-colors hover:bg-surface-raised hover:text-accent"
                >
                  Mark unread
                </button>
              </>
            ) : null}
            {hasPlace ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  resetPlace(storyId);
                  setOpen(false);
                }}
                data-tap="tint"
                className="block w-full whitespace-nowrap px-3 py-2 text-left text-text transition-colors hover:bg-surface-raised hover:text-accent"
              >
                Reset progress
              </button>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}

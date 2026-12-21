// Kebab-style menu for read story cards. Shows a small "⋯" button
// in the corner of read cards; opens a one-item menu with
// "Mark unread". Wrapping the StoryCard (a <Link>) in a parent div
// with a floating button avoids any gesture conflict with
// navigation.

import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useStoriesRead } from "./useStoriesRead.ts";

type Props = {
  storyId: string;
  read: boolean;
  children: ReactNode;
};

export function StoryCardMenu({ storyId, read, children }: Props) {
  const { markUnread } = useStoriesRead();
  const [open, setOpen] = useState(false);

  if (!read) return <>{children}</>;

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
          <div className="absolute right-1.5 top-8 z-50 overflow-hidden rounded-md border border-border bg-surface text-sm shadow-md">
            <Link
              to={`/stories/${storyId}/summary`}
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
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
              className="block w-full whitespace-nowrap px-3 py-2 text-left text-text transition-colors hover:bg-surface-raised hover:text-accent"
            >
              Mark unread
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

// The bar at the bottom of a phone: an icon for each group of pages, with one green highlight that
// slides to the current one, as in Tabs.tsx.

import { Link, useLocation } from "react-router-dom";
import { useDueCards } from "../review/useDueCards.ts";
import { LESSONS_PATH } from "./lessonNavigation.ts";
import { groupAt, GROUPS } from "./pages.ts";

const ICONS: Record<string, string> = {
  Learn: "M1.5 9 12 4l10.5 5L12 14zM6 11.2V17c0 1.6 2.7 2.9 6 2.9s6-1.3 6-2.9v-5.8M22.5 9v6", // a graduation hat
  Practice: "M8 12h8M5 6h3v12H5zM16 6h3v12h-3zM2 9.5v5M22 9.5v5", // a dumbbell
  Immerse: "M4 10h16v10H4zM4 10 3.2 6.3 18.7 3l.8 3.7zM8 5.3l2.5 3.4M13 4.2l2.5 3.4", // a clapperboard
  Me: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.5 3.5-6.5 8-6.5s8 2 8 6.5",
};

export function TabBar() {
  const at = groupAt(useLocation().pathname);
  const { due } = useDueCards(LESSONS_PATH);
  return (
    <nav aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 h-[var(--bar-h)] border-t border-border bg-bg px-2 pt-2 md:hidden">
      <div className="relative flex h-13">
        <span aria-hidden="true" style={{ width: `${100 / GROUPS.length}%`, transform: `translateX(${Math.max(0, at) * 100}%)` }}
          className={`absolute inset-y-0 left-0 flex items-center justify-center transition-[transform,opacity] duration-250 ease-(--ease-out) motion-reduce:transition-none ${at < 0 ? "opacity-0" : ""}`}>
          <span className="h-11 w-17 rounded-full bg-accent-bg" />
        </span>
        {GROUPS.map(({ to, label }, i) => (
          <Link key={label} to={to} data-sound="pick" aria-label={label} aria-current={i === at ? "page" : undefined}
            className={`relative flex flex-1 items-center justify-center transition-colors duration-200 ${i === at ? "text-accent-fg" : "text-text-muted"}`}>
            <span className="relative">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7 fill-none stroke-current stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round]">
                <path d={ICONS[label]} />
              </svg>
              {label === "Practice" && due ? (
                <span className="absolute -top-0.5 -right-2 size-2 rounded-full bg-highlight">
                  <span className="sr-only">Flashcards to review</span>
                </span>
              ) : null}
            </span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

// Words | Sentences | Lessons | Games | Dictionary tab header shared by the Learn pages.

import { Tabs, type Tab } from "./Tabs.tsx";
import { LESSONS_PATH } from "./lessonNavigation.ts";

const TABS: Tab[] = [
  { to: "/review", label: "Words", end: true },
  { to: "/review/sentences", label: "Sentences", end: true },
  { to: LESSONS_PATH, label: "Lessons" },
  { to: "/review/games", label: "Games", end: true },
  { to: "/library", label: "Dictionary" },
];

export function ReviewTabs() {
  return (
    <Tabs
      tabs={TABS}
      className="justify-between gap-2 sm:justify-start"
      tabClassName="min-w-11 justify-center px-0.5 text-xs sm:px-3 sm:text-sm"
      highlightClassName="-inset-x-1.5 sm:inset-x-0"
    />
  );
}

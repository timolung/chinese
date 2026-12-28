// Words | Sentences | Lessons | Games | Dictionary tab header shared by the Learn pages.

import { useLocation } from "react-router-dom";
import { Tabs, type Tab } from "./Tabs.tsx";
import { isLessonPage, LESSONS_PATH, wordsFromLessons } from "./lessonNavigation.ts";

const OTHER_TABS: Tab[] = [
  { to: "/review/sentences", label: "Sentences", end: true },
  { to: LESSONS_PATH, label: "Lessons" },
  { to: "/review/games", label: "Games", end: true },
  { to: "/library", label: "Dictionary" },
];

export function ReviewTabs() {
  const { pathname, state } = useLocation();
  const wordsState = pathname === "/review" ? state : isLessonPage(pathname) ? wordsFromLessons : undefined;
  return (
    <Tabs
      tabs={[
        { to: "/review", label: "Words", end: true, state: wordsState },
        ...OTHER_TABS,
      ]}
      className="justify-between gap-2 sm:justify-start"
      tabClassName="min-w-11 justify-center px-0.5 text-xs sm:px-3 sm:text-sm"
      highlightClassName="-inset-x-1.5 sm:inset-x-0"
    />
  );
}

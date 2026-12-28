// Words | Sentences | Lessons | Games | Dictionary tab header shared by the Learn pages.

import { Tabs, type Tab } from "./Tabs.tsx";

const TABS: Tab[] = [
  { to: "/review", label: "Words", end: true },
  { to: "/review/sentences", label: "Sentences", end: true },
  { to: "/review/lessons", label: "Lessons", end: true },
  { to: "/review/games", label: "Games", end: true },
  { to: "/library", label: "Dictionary" },
];

export function ReviewTabs() {
  return (
    // Five tabs just fit on a phone.
    <Tabs
      tabs={TABS}
      className="justify-between gap-2 sm:justify-start"
      tabClassName="min-w-11 justify-center px-0.5 text-xs sm:px-3 sm:text-sm"
    />
  );
}

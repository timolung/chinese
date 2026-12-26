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
      className="justify-between sm:justify-start sm:gap-1"
      tabClassName="px-1.5 text-[13px] sm:px-3 sm:text-sm"
    />
  );
}

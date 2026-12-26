// Words | Grammar tab header shared by the Dictionary pages, /library and /library/grammar.

import { Tabs, type Tab } from "./Tabs.tsx";

const TABS: Tab[] = [
  { to: "/library", label: "Words", end: true },
  { to: "/library/grammar", label: "Grammar" },
];

export function LibraryTabs() {
  return <Tabs tabs={TABS} className="gap-1" tabClassName="px-3 text-sm" />;
}

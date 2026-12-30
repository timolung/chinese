// The pages of one group of the menu, as tabs at the top of each of them.

import type { Page } from "./pages.ts";
import { Tabs } from "./Tabs.tsx";

export function GroupTabs({ pages }: { pages: Page[] }) {
  return <Tabs tabs={pages} className="gap-1" tabClassName="px-3 text-sm" />;
}

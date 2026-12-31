// The pages of one group, as tabs at the top of each of them.

import type { Page } from "./pages.ts";
import { Tabs } from "./Tabs.tsx";

export function GroupTabs({ pages }: { pages: Page[] }) {
  return <Tabs tabs={pages} className="min-[375px]:gap-1" tabClassName="px-2 text-[13px] min-[375px]:px-3 min-[375px]:text-sm" />;
}

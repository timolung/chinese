// The frame of the Review pages, dictionary included. It holds their tabs, so
// that these stay put, and their highlight can slide, while the page changes.

import { useLocation } from "react-router-dom";
import { PageFade } from "../tap/PageFade.tsx";
import { GroupTabs } from "./GroupTabs.tsx";
import { LibraryTabs } from "./LibraryTabs.tsx";
import { REVIEW_PAGES } from "./pages.ts";

export function LearnLayout() {
  const inDictionary = useLocation().pathname.startsWith("/library");
  return (
    <div className={inDictionary ? "space-y-5" : "space-y-6"}>
      <GroupTabs pages={REVIEW_PAGES} />
      {inDictionary ? <LibraryTabs /> : null}
      <PageFade />
    </div>
  );
}

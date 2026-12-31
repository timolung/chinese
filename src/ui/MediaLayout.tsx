// The frame of Stories and Reels. It holds their tabs, so that these stay put while the page
// changes. A reel is as high as what they leave of the screen, which --media-tabs tells it.

import type { CSSProperties } from "react";
import { PageFade } from "../tap/PageFade.tsx";
import { GroupTabs } from "./GroupTabs.tsx";
import { IMMERSE_PAGES } from "./pages.ts";

export function MediaLayout() {
  return (
    <div className="-mt-5" style={{ "--media-tabs": "3rem" } as CSSProperties}>
      <div className="h-[var(--media-tabs)]">
        <GroupTabs pages={IMMERSE_PAGES} />
      </div>
      <PageFade />
    </div>
  );
}

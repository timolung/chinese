// The frame of Stories and Reels. It holds their tabs, so that these stay put while the page
// changes, in the same place as those of Practice. A reel is as high as what they leave of the screen, which --media-tabs tells it.

import type { CSSProperties } from "react";
import { PageFade } from "../tap/PageFade.tsx";
import { GroupTabs } from "./GroupTabs.tsx";
import { IMMERSE_PAGES } from "./pages.ts";

export function MediaLayout() {
  return (
    <div className="-mt-6" style={{ "--media-tabs": "4.5rem" } as CSSProperties}>
      <div className="h-[var(--media-tabs)] pt-6">
        <GroupTabs pages={IMMERSE_PAGES} />
      </div>
      <PageFade />
    </div>
  );
}

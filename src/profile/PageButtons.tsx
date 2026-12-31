// Sync and Settings, beside the title of Profile. On a computer they are in the header.

import { openSettings } from "../settings/settingsOpen.ts";
import { SyncButton } from "../ui/SyncButton.tsx";

const BUTTON = "min-h-11 rounded-full border border-border bg-surface ";

export function PageButtons() {
  return (
    <div className="flex gap-2 md:hidden">
      <SyncButton className={BUTTON + "px-3.5"} />
      <button type="button" onClick={openSettings} aria-label="Settings" data-sound="open"
        className={BUTTON + "flex min-w-11 items-center justify-center text-text-muted"}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5.5 fill-none stroke-current stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round]">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M10.3 3h3.4l.5 2.6 2 1.2 2.5-.9 1.7 3-2 1.7v2.4l2 1.7-1.7 3-2.5-.9-2 1.2-.5 2.6h-3.4l-.5-2.6-2-1.2-2.5.9-1.7-3 2-1.7v-2.4l-2-1.7 1.7-3 2.5.9 2-1.2z" />
        </svg>
      </button>
    </div>
  );
}

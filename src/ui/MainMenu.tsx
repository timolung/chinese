// The menu on a phone. A group opens its first page, and its arrow (or a hold) the others.

import { Link, useLocation } from "react-router-dom";
import { openSettings } from "../settings/settingsOpen.ts";
import { HoldMenuItem } from "./HoldMenuItem.tsx";
import { GROUPS, isIn, pageOf } from "./pages.ts";
import { SyncButton } from "./SyncButton.tsx";

const ROW = "flex min-h-11 items-center border-t border-border px-4 text-left text-sm transition-colors hover:bg-surface-raised hover:text-accent ";

export function MainMenu({ onClose }: { onClose: () => void }) {
  const here = pageOf(useLocation().pathname);
  return (
    <nav aria-label="Menu" className="dim absolute inset-x-0 top-full flex flex-col border-b border-border bg-surface shadow-md md:hidden">
      {GROUPS.map((group) =>
        group.pages ? (
          <HoldMenuItem key={group.label} item={group} pages={group.pages.slice(1)} current={isIn(group, here)} variant="mobile" onNavigate={onClose} />
        ) : (
          <Link key={group.label} to={group.to} onClick={onClose} data-tap="tint" data-sound="open"
            aria-current={isIn(group, here) ? "page" : undefined}
            className={ROW + (isIn(group, here) ? "bg-surface-raised text-accent" : "text-text")}>
            {group.label}
          </Link>
        ),
      )}
      <button type="button" data-tap="tint" data-sound="open" className={ROW + "text-text"}
        onClick={() => {
          onClose();
          openSettings();
        }}>
        Settings
      </button>
      <div className="border-t border-border px-4 py-3">
        <SyncButton />
      </div>
    </nav>
  );
}

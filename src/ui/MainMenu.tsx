// The menu on a phone: every page at once, so that each is one tap from here.

import { Link, useLocation } from "react-router-dom";
import { openSettings } from "../settings/settingsOpen.ts";
import { GROUPS, pageOf } from "./pages.ts";
import { SyncButton } from "./SyncButton.tsx";

const ROW = "flex min-h-11 items-center px-4 text-left text-sm transition-colors ";
const TILE = "flex min-h-11 flex-1 items-center justify-center rounded-md border px-1 text-sm transition-colors ";

export function MainMenu({ onClose }: { onClose: () => void }) {
  const here = pageOf(useLocation().pathname);
  const link = (to: string, label: string, look: string, current: string, other: string) => (
    <Link key={to} to={to} onClick={onClose} data-tap="tint" data-sound="open"
      aria-current={to === here ? "page" : undefined} className={look + (to === here ? current : other)}>
      {label}
    </Link>
  );
  return (
    <nav aria-label="Menu" className="dim absolute inset-x-0 top-full max-h-[calc(100dvh-var(--header-h))] divide-y divide-border overflow-y-auto border-b border-border bg-surface shadow-md md:hidden">
      {GROUPS.map(({ to, label, pages }) =>
        pages ? (
          <div key={label} role="group" aria-label={label} className="px-4 pb-3 pt-2">
            <p className="mb-1.5 text-xs text-text-muted">{label}</p>
            <div className="flex gap-2">
              {pages.map((p) => link(p.to, p.label, TILE, "border-accent-border bg-accent-bg text-accent-fg", "border-border bg-bg text-text"))}
            </div>
          </div>
        ) : (
          link(to, label, ROW, "text-accent", "text-text")
        ),
      )}
      <div className="flex items-center justify-between pr-4">
        <button type="button" data-tap="tint" data-sound="open" className={ROW + "flex-1 text-text"}
          onClick={() => {
            onClose();
            openSettings();
          }}>
          Settings
        </button>
        <SyncButton />
      </div>
    </nav>
  );
}

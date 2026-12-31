// The frame of nearly every page: the header on a computer, the bar at the bottom on a phone.

import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { ErrorBoundary } from "./ErrorBoundary.tsx";
import { HeaderPanda } from "../panda/HeaderPanda.tsx";
import { SyncButton } from "./SyncButton.tsx";
import { openSettings } from "../settings/settingsOpen.ts";
import { LESSONS_PATH } from "./lessonNavigation.ts";
import { HoldMenuItem } from "./HoldMenuItem.tsx";
import { groupAt, GROUPS, isFull } from "./pages.ts";
import { TabBar } from "./TabBar.tsx";

const PANDA_HOP_MS = 500;

export function Layout() {
  const [pandaBoing, setPandaBoing] = useState(false);
  const [pandaNonce, setPandaNonce] = useState(0);
  const pandaTimer = useRef<number | null>(null);
  const location = useLocation();
  const here = groupAt(location.pathname);
  const full = isFull(location.pathname);

  const pokePanda = () => {
    if (pandaTimer.current !== null) window.clearTimeout(pandaTimer.current);
    setPandaBoing(true);
    setPandaNonce((n) => n + 1);
    pandaTimer.current = window.setTimeout(() => {
      setPandaBoing(false);
      pandaTimer.current = null;
    }, PANDA_HOP_MS);
  };

  useEffect(
    () => () => {
      if (pandaTimer.current !== null) window.clearTimeout(pandaTimer.current);
    },
    [],
  );

  return (
    <div className={`mx-auto flex min-h-full max-w-3xl flex-col ${full ? "" : "has-bar"}`}>
      <header className="sticky top-0 z-40 hidden h-[var(--header-h)] items-center justify-between gap-3 border-b border-border bg-bg/95 px-4 backdrop-blur md:flex">
        <div className="flex items-center gap-2 font-display text-lg font-medium tracking-tight">
          <Link
            to={LESSONS_PATH}
            onClick={pokePanda}
            data-sound="open"
            aria-label="Home"
            className="-m-1 inline-flex items-center justify-center rounded-full p-1 focus:outline-none focus-visible:outline-none"
          >
            <span
              key={pandaNonce}
              className={
                "h-7 w-7 " +
                (pandaBoing
                  ? "[animation:panda-roll_0.5s_cubic-bezier(0.22,1,0.36,1)]"
                  : "")
              }
            >
              <HeaderPanda />
            </span>
          </Link>
          <Link
            to={LESSONS_PATH}
            onClick={pokePanda}
            data-sound="open"
            className="text-text transition-colors duration-200 hover:text-accent"
          >
            HSK
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <nav className="flex gap-4 text-sm text-text-muted">
            {GROUPS.map((group, i) =>
              group.pages ? (
                <HoldMenuItem key={group.label} item={group} pages={group.pages.slice(1)} current={i === here} />
              ) : (
                <Link
                  key={group.label}
                  to={group.to}
                  data-sound="open"
                  aria-current={i === here ? "page" : undefined}
                  className={"transition-colors duration-200 " + (i === here ? "text-accent" : "hover:text-accent")}
                >
                  {group.label}
                </Link>
              ),
            )}
            <button
              type="button"
              onClick={openSettings}
              data-sound="open"
              className="transition-colors duration-200 hover:text-accent"
            >
              Settings
            </button>
          </nav>
          <SyncButton />
        </div>
      </header>
      <main className="flex-1 px-4 pt-6 pb-[calc(1.5rem+var(--bar-h))]">
        <ErrorBoundary resetKey={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
      {full ? null : <TabBar />}
    </div>
  );
}

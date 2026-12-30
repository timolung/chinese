import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { ErrorBoundary } from "./ErrorBoundary.tsx";
import { HeaderPanda } from "../panda/HeaderPanda.tsx";
import { SyncButton } from "./SyncButton.tsx";
import { openSettings } from "../settings/settingsOpen.ts";
import { LESSONS_PATH } from "./lessonNavigation.ts";
import { HoldMenuItem } from "./HoldMenuItem.tsx";
import { MainMenu } from "./MainMenu.tsx";
import { GROUPS, isIn, pageOf } from "./pages.ts";

const PANDA_HOP_MS = 500;

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [pandaBoing, setPandaBoing] = useState(false);
  const [pandaNonce, setPandaNonce] = useState(0);
  const pandaTimer = useRef<number | null>(null);
  const location = useLocation();
  const here = pageOf(location.pathname);

  const headerRef = useRef<HTMLElement | null>(null);

  const closeMenu = () => setMenuOpen(false);

  // Mobile menu: dismiss on any tap outside the header or any scroll.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onScroll = () => setMenuOpen(false);
    const onTouchMove = (e: TouchEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("touchmove", onTouchMove);
    };
  }, [menuOpen]);

  const triggerHop = () => {
    if (pandaTimer.current !== null) window.clearTimeout(pandaTimer.current);
    setPandaBoing(true);
    setPandaNonce((n) => n + 1);
    pandaTimer.current = window.setTimeout(() => {
      setPandaBoing(false);
      pandaTimer.current = null;
    }, PANDA_HOP_MS);
  };

  const pokePanda = () => {
    closeMenu();
    triggerHop();
  };

  useEffect(
    () => () => {
      if (pandaTimer.current !== null) window.clearTimeout(pandaTimer.current);
    },
    [],
  );

  return (
    <div className="mx-auto flex min-h-full max-w-3xl flex-col">
      <header
        ref={headerRef}
        className="sticky top-0 z-40 flex h-[var(--header-h)] items-center justify-between gap-3 border-b border-border bg-bg/95 px-4 backdrop-blur"
      >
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

        {/* Desktop nav */}
        <div className="hidden items-center gap-3 md:flex">
          <nav className="flex gap-4 text-sm text-text-muted">
            {GROUPS.map((group) =>
              group.pages ? (
                <HoldMenuItem key={group.label} item={group} pages={group.pages.slice(1)} current={isIn(group, here)} variant="desktop" />
              ) : (
                <Link
                  key={group.label}
                  to={group.to}
                  data-sound="open"
                  aria-current={isIn(group, here) ? "page" : undefined}
                  className={"transition-colors duration-200 " + (isIn(group, here) ? "text-accent" : "hover:text-accent")}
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

        {/* Mobile: hamburger (bars morph into an X). */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="flex size-11 items-center justify-center rounded-sm border border-border text-text transition-colors duration-200 hover:border-accent-border hover:text-accent md:hidden"
          >
            <span className="relative block h-4 w-5">
              <span
                className={
                  "absolute left-0 block h-0.5 w-5 bg-current transition-transform duration-200 ease-out " +
                  (menuOpen ? "top-[7px] rotate-45" : "top-0")
                }
              />
              <span
                className={
                  "absolute left-0 top-[7px] block h-0.5 w-5 bg-current transition-opacity duration-200 ease-out " +
                  (menuOpen ? "opacity-0" : "opacity-100")
                }
              />
              <span
                className={
                  "absolute left-0 block h-0.5 w-5 bg-current transition-transform duration-200 ease-out " +
                  (menuOpen ? "top-[7px] -rotate-45" : "top-[14px]")
                }
              />
            </span>
          </button>
        </div>

        {menuOpen ? <MainMenu onClose={closeMenu} /> : null}
      </header>
      <main className="flex-1 px-4 py-6">
        <ErrorBoundary resetKey={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}

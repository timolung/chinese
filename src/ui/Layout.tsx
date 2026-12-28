import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ErrorBoundary } from "./ErrorBoundary.tsx";
import { HeaderPanda } from "../panda/HeaderPanda.tsx";
import { SyncButton } from "./SyncButton.tsx";
import { openSettings } from "../settings/settingsOpen.ts";
import { ProfileAvatar } from "../profile/ProfileAvatar.tsx";
import { isLessonPage, LESSONS_PATH, lessonsNow, wordsFromLessons } from "./lessonNavigation.ts";

type NavItem = {
  to: string;
  label: string;
  children?: { to: string; label: string }[];
};

const navItems: NavItem[] = [
  {
    to: LESSONS_PATH,
    label: "Lessons",
    children: [
      { to: "/review", label: "Words" },
      { to: "/review/sentences", label: "Sentences" },
      { to: "/library", label: "Dictionary" },
    ],
  },
  {
    to: "/review/games",
    label: "Games",
    children: [{ to: "/leaderboard", label: "Leaderboard" }],
  },
  { to: "/stories", label: "Stories" },
  { to: "/reels", label: "Reels" },
];
const profileItem: NavItem = { to: "/profile", label: "Profile" };
const barItems = [...navItems, profileItem]; // desktop
const menuItems = [profileItem, ...navItems]; // the hamburger menu

// The Lessons menu also covers the other Learn pages. Games has its own entry.
function isCurrent(to: string, pathname: string): boolean {
  if (to === LESSONS_PATH)
    return (isCurrent("/review", pathname) && !isCurrent("/review/games", pathname)) ||
      isCurrent("/library", pathname);
  return pathname === to || pathname.startsWith(`${to}/`);
}

const HOLD_MS = 450;
const PANDA_HOP_MS = 500;

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [pandaBoing, setPandaBoing] = useState(false);
  const [pandaNonce, setPandaNonce] = useState(0);
  const pandaTimer = useRef<number | null>(null);
  const location = useLocation();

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
            state={lessonsNow}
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
            state={lessonsNow}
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
            {barItems.map((item) => {
              if (item.children) {
                return (
                  <HoldMenuItem
                    key={item.to}
                    item={{ ...item, children: item.children }}
                    variant="desktop"
                  />
                );
              }
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  data-sound="open"
                  className={({ isActive }) =>
                    "transition-colors duration-200 " +
                    (isActive ? "text-accent" : "hover:text-accent")
                  }
                >
                  {item.label}
                </NavLink>
              );
            })}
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
          <ProfileAvatar />
        </div>

        {/* Mobile: profile avatar + hamburger (bars morph into an X). */}
        <div className="flex items-center gap-2 md:hidden">
          <ProfileAvatar onClick={closeMenu} />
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

        {/* Mobile dropdown */}
        {menuOpen && (
          <div
            key={location.pathname}
            className="dim absolute inset-x-0 top-full border-b border-border bg-surface shadow-md md:hidden"
          >
            <nav className="flex flex-col">
              {menuItems.map((item) => {
                if (item.children) {
                  return (
                    <HoldMenuItem
                      key={item.to}
                      item={{ ...item, children: item.children }}
                      variant="mobile"
                      onNavigate={closeMenu}
                    />
                  );
                }
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={closeMenu}
                    data-tap="tint"
                    data-sound="open"
                    className={({ isActive }) =>
                      "flex min-h-11 items-center border-t border-border px-4 text-sm transition-colors " +
                      (isActive
                        ? "bg-surface-raised text-accent"
                        : "text-text hover:bg-surface-raised hover:text-accent")
                    }
                  >
                    {item.label}
                  </NavLink>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  closeMenu();
                  openSettings();
                }}
                data-tap="tint"
                data-sound="open"
                className="min-h-11 border-t border-border px-4 text-left text-sm text-text transition-colors hover:bg-surface-raised hover:text-accent"
              >
                Settings
              </button>
              <div className="border-t border-border px-4 py-3">
                <SyncButton />
              </div>
            </nav>
          </div>
        )}
      </header>
      <main className="flex-1 px-4 py-6">
        <ErrorBoundary resetKey={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}

type HoldMenuItemProps = {
  item: NavItem & { children: NonNullable<NavItem["children"]> };
  variant: "desktop" | "mobile";
  onNavigate?: () => void;
};

// A nav entry with two ways into the submenu:
//   - Tap the chevron → open submenu (does not navigate)
//   - Press-and-hold anywhere on the item → open submenu
// A plain tap on the label navigates to the item's route.
function HoldMenuItem({ item, variant, onNavigate }: HoldMenuItemProps) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const current = isCurrent(item.to, location.pathname);
  const linkState = item.to === LESSONS_PATH ? lessonsNow : undefined;
  const timerRef = useRef<number | null>(null);
  const heldRef = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const cancelTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const startHold = () => {
    cancelTimer();
    heldRef.current = false;
    timerRef.current = window.setTimeout(() => {
      heldRef.current = true;
      setOpen(true);
    }, HOLD_MS);
  };

  const endHold = () => {
    cancelTimer();
  };

  const onLabelClick = (e: React.MouseEvent) => {
    // Hold fired — swallow the navigate and keep the submenu open.
    if (heldRef.current) {
      e.preventDefault();
      heldRef.current = false;
      return;
    }
    // Normal tap → navigate.
    setOpen(false);
    onNavigate?.();
  };

  const onChevronClick = (e: React.MouseEvent) => {
    // The chevron is its own button inside a container that also has
    // hold handlers. If the hold already fired, no-op (the menu is
    // already open); otherwise this is a plain tap on the arrow.
    e.preventDefault();
    e.stopPropagation();
    if (heldRef.current) {
      heldRef.current = false;
      return;
    }
    setOpen((v) => !v);
  };

  const choose = (to: string) => {
    setOpen(false);
    onNavigate?.();
    if (to === "/review" && to === location.pathname && !location.search && !location.hash) return;
    const state = to === "/review" && isLessonPage(location.pathname) ? wordsFromLessons : undefined;
    navigate(to, { state });
  };

  // Dismiss on outside click or route change.
  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDocDown);
    return () => document.removeEventListener("pointerdown", onDocDown);
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => () => cancelTimer(), []);

  if (variant === "desktop") {
    return (
      <div
        ref={containerRef}
        onPointerDown={startHold}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onPointerCancel={endHold}
        onContextMenu={(e) => e.preventDefault()}
        className="relative inline-flex select-none items-center gap-0.5"
      >
        <Link
          to={item.to}
          state={linkState}
          onClick={onLabelClick}
          data-sound="open"
          aria-current={current ? "page" : undefined}
          className={
            "transition-colors duration-200 " +
            (current ? "text-accent" : "hover:text-accent")
          }
        >
          {item.label}
        </Link>
        <button
          type="button"
          onClick={onChevronClick}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Open ${item.label} submenu`}
          className="rounded p-0.5 text-text-muted transition-colors duration-200 hover:text-accent"
        >
          <Chevron />
        </button>
        {open ? (
          <div
            role="menu"
            className="dim absolute left-0 top-full z-50 mt-1 min-w-[8rem] overflow-hidden rounded-md border border-border bg-surface shadow-md"
          >
            {item.children.map((c) => (
              <button
                key={c.to}
                role="menuitem"
                data-tap="tint"
                data-sound="open"
                onClick={() => choose(c.to)}
                className="block w-full px-3 py-2 text-left text-sm text-text transition-colors hover:bg-surface-raised hover:text-accent"
              >
                {c.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  // Mobile. The row is split into a NavLink (navigates on tap) and
  // a chevron button (opens submenu on tap). Hold anywhere on the row
  // also opens the submenu.
  const isFeedActive = location.pathname === item.to;
  return (
    <div
      ref={containerRef}
      onPointerDown={startHold}
      onPointerUp={endHold}
      onPointerLeave={endHold}
      onPointerCancel={endHold}
      onContextMenu={(e) => e.preventDefault()}
      className={
        "relative flex select-none items-stretch border-t border-border text-sm " +
        (isFeedActive ? "bg-surface-raised" : "")
      }
    >
      <Link
        to={item.to}
        state={linkState}
        onClick={onLabelClick}
        data-tap="tint"
        data-sound="open"
        aria-current={current ? "page" : undefined}
        className={
          "flex-1 px-4 py-3 transition-colors " +
          (current
            ? "text-accent"
            : "text-text hover:bg-surface-raised hover:text-accent")
        }
      >
        {item.label}
      </Link>
      <button
        type="button"
        onClick={onChevronClick}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Open ${item.label} submenu`}
        className="flex items-center px-4 text-text-muted transition-colors hover:bg-surface-raised hover:text-accent"
      >
        <Chevron />
      </button>
      {open ? (
        <div
          role="menu"
          className="dim absolute inset-x-0 top-full z-10 bg-surface"
        >
          {item.children.map((c) => (
            <button
              key={c.to}
              role="menuitem"
              data-tap="tint"
              data-sound="open"
              onClick={() => choose(c.to)}
              className="block w-full border-t border-border px-4 py-3 pl-10 text-left text-sm text-text transition-colors hover:bg-surface-raised hover:text-accent"
            >
              {c.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Chevron() {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden="true"
      className="h-3 w-3 shrink-0 opacity-70"
    >
      <path
        d="M3 4.5l3 3 3-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

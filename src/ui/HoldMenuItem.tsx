import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { Page } from "./pages.ts";

const HOLD_MS = 450;

type HoldMenuItemProps = {
  item: Page;
  pages: Page[]; // in the dropdown
  current: boolean;
  variant: "desktop" | "mobile";
  onNavigate?: () => void;
};

// A nav entry with two ways into the submenu:
//   - Tap the chevron → open submenu (does not navigate)
//   - Press-and-hold anywhere on the item → open submenu
// A plain tap on the label navigates to the item's route.
export function HoldMenuItem({ item, pages, current, variant, onNavigate }: HoldMenuItemProps) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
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
    navigate(to);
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
            {pages.map((c) => (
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
          {pages.map((c) => (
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

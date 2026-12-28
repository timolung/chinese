// A row of links to pages, with one green highlight that slides to the current
// one.

import { useLayoutEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { lessMotion } from "../tap/lessMotion.ts";

export type Tab = { to: string; label: string; end?: boolean; state?: unknown };

export function Tabs({
  tabs,
  className,
  tabClassName,
  highlightClassName = "",
}: {
  tabs: Tab[];
  className: string;
  tabClassName: string;
  highlightClassName?: string;
}) {
  const { pathname } = useLocation();
  const row = useRef<HTMLElement>(null);
  const highlight = useRef<HTMLSpanElement>(null);

  // Slides, but not to its first place.
  useLayoutEffect(() => {
    place(row.current!, highlight.current!, highlight.current!.style.width !== "");
  }, [pathname]);

  // The tabs change size when the font has loaded, or the window does.
  useLayoutEffect(() => {
    const sizes = new ResizeObserver(() => place(row.current!, highlight.current!, null));
    for (const tab of row.current!.querySelectorAll("a")) sizes.observe(tab);
    return () => sizes.disconnect();
  }, []);

  return (
    <nav ref={row} className={"relative flex " + className}>
      <span
        ref={highlight}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0"
      >
        <span className={`absolute inset-0 rounded-md bg-accent-bg ${highlightClassName}`} />
      </span>
      {tabs.map(({ to, label, end, state }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          state={state}
          data-sound="pick"
          className={({ isActive }) =>
            "relative flex min-h-11 items-center rounded-md transition-colors duration-200 " +
            tabClassName +
            (isActive ? " text-accent-fg" : " text-text-muted hover:text-accent")
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

// slide: null leaves a slide that is under way alone.
function place(row: HTMLElement, highlight: HTMLElement, slide: boolean | null): void {
  const tab = row.querySelector<HTMLElement>("a[aria-current=page]");
  if (!tab) return;
  const { style } = highlight;
  const width = `${tab.offsetWidth}px`;
  const transform = `translateX(${tab.offsetLeft}px)`;
  if (style.width === width && style.transform === transform) return;
  style.transition =
    slide && !lessMotion() ? "transform 0.2s var(--ease-out), width 0.2s var(--ease-out)" : "none";
  style.width = width;
  style.transform = transform;
}

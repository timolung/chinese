import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { SyncButton } from "./SyncButton.tsx";

const navItems = [
  { to: "/review", label: "Review" },
  { to: "/library", label: "Library" },
  { to: "/video", label: "Saved" },
  { to: "/feed", label: "Feed" },
  { to: "/stories", label: "Stories" },
];

export function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  // Close menu whenever the route changes.
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="mx-auto flex min-h-full max-w-3xl flex-col">
      <header className="sticky top-0 z-40 flex h-[var(--header-h)] items-center justify-between gap-3 border-b border-neutral-800 bg-neutral-950/95 px-4 backdrop-blur">
        <NavLink
          to="/"
          onClick={closeMenu}
          className="flex items-center gap-2 text-lg font-semibold tracking-tight"
        >
          <img src="./panda.svg" alt="" className="h-6 w-6" />
          HSK
        </NavLink>

        {/* Desktop nav */}
        <div className="hidden items-center gap-3 md:flex">
          <nav className="flex gap-4 text-sm text-neutral-400">
            {navItems.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  isActive ? "text-neutral-100" : "hover:text-neutral-200"
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <SyncButton />
        </div>

        {/* Mobile hamburger */}
        <button
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
          className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded border border-neutral-800 text-neutral-200 md:hidden"
        >
          <span className="block h-0.5 w-5 bg-current" />
          <span className="block h-0.5 w-5 bg-current" />
          <span className="block h-0.5 w-5 bg-current" />
        </button>

        {/* Mobile dropdown */}
        {menuOpen && (
          <div
            key={location.pathname}
            className="absolute inset-x-0 top-full border-b border-neutral-800 bg-neutral-950 shadow-lg md:hidden"
          >
            <nav className="flex flex-col">
              {navItems.map(({ to, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    "border-t border-neutral-900 px-4 py-3 text-sm " +
                    (isActive
                      ? "bg-neutral-900 text-neutral-100"
                      : "text-neutral-300 hover:bg-neutral-900")
                  }
                >
                  {label}
                </NavLink>
              ))}
              <div className="border-t border-neutral-900 px-4 py-3">
                <SyncButton />
              </div>
            </nav>
          </div>
        )}
      </header>
      <main className="flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}

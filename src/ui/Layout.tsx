import { NavLink, Outlet } from "react-router-dom";

export function Layout() {
  return (
    <div className="mx-auto flex min-h-full max-w-3xl flex-col">
      <header className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
        <NavLink to="/" className="text-lg font-semibold tracking-tight">
          HSK
        </NavLink>
        <nav className="flex gap-4 text-sm text-neutral-400">
          <NavLink
            to="/review"
            className={({ isActive }) =>
              isActive ? "text-neutral-100" : "hover:text-neutral-200"
            }
          >
            Review
          </NavLink>
          <NavLink
            to="/library"
            className={({ isActive }) =>
              isActive ? "text-neutral-100" : "hover:text-neutral-200"
            }
          >
            Library
          </NavLink>
        </nav>
      </header>
      <main className="flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}

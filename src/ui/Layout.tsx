import { NavLink, Outlet } from "react-router-dom";
import { SyncButton } from "./SyncButton.tsx";

export function Layout() {
  return (
    <div className="mx-auto flex min-h-full max-w-3xl flex-col">
      <header className="flex items-center justify-between gap-3 border-b border-neutral-800 px-4 py-3">
        <NavLink to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <img src="./panda.svg" alt="" className="h-6 w-6" />
          HSK
        </NavLink>
        <div className="flex items-center gap-3">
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
            <NavLink
              to="/video"
              className={({ isActive }) =>
                isActive ? "text-neutral-100" : "hover:text-neutral-200"
              }
            >
              Saved
            </NavLink>
            <NavLink
              to="/feed"
              className={({ isActive }) =>
                isActive ? "text-neutral-100" : "hover:text-neutral-200"
              }
            >
              Feed
            </NavLink>
            <NavLink
              to="/stories"
              className={({ isActive }) =>
                isActive ? "text-neutral-100" : "hover:text-neutral-200"
              }
            >
              Stories
            </NavLink>
          </nav>
          <SyncButton />
        </div>
      </header>
      <main className="flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}

// Words | Sentences | Lessons | Games tab header shared by the Learn pages.

import { NavLink } from "react-router-dom";

const tab = ({ isActive }: { isActive: boolean }) =>
  "rounded-md px-3 py-1.5 text-sm transition-colors " +
  (isActive
    ? "bg-accent-bg text-accent-fg"
    : "text-text-muted hover:text-accent");

export function ReviewTabs() {
  return (
    <nav className="flex gap-1">
      <NavLink to="/review" end className={tab}>
        Words
      </NavLink>
      <NavLink to="/review/sentences" end className={tab}>
        Sentences
      </NavLink>
      <NavLink to="/review/lessons" end className={tab}>
        Lessons
      </NavLink>
      <NavLink to="/review/games" end className={tab}>
        Games
      </NavLink>
    </nav>
  );
}

// Words | Sentences | Lessons | Games | Dictionary tab header shared by the Learn pages.

import { NavLink } from "react-router-dom";

const tab = ({ isActive }: { isActive: boolean }) =>
  "rounded-md px-1.5 py-1.5 text-[13px] transition-colors sm:px-3 sm:text-sm " +
  (isActive
    ? "bg-accent-bg text-accent-fg"
    : "text-text-muted hover:text-accent");

export function ReviewTabs() {
  return (
    // Five tabs just fit on a phone.
    <nav className="flex justify-between sm:justify-start sm:gap-1">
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
      <NavLink to="/library" className={tab}>
        Dictionary
      </NavLink>
    </nav>
  );
}

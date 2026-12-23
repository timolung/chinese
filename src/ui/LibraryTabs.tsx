// Words | Grammar tab header shared by the Dictionary pages, /library and /library/grammar.

import { NavLink } from "react-router-dom";

const tab = ({ isActive }: { isActive: boolean }) =>
  "rounded-md px-3 py-1.5 text-sm transition-colors " +
  (isActive
    ? "bg-accent-bg text-accent-fg"
    : "text-text-muted hover:text-accent");

export function LibraryTabs() {
  return (
    <nav className="flex gap-1">
      <NavLink to="/library" end className={tab}>
        Words
      </NavLink>
      <NavLink to="/library/grammar" className={tab}>
        Grammar
      </NavLink>
    </nav>
  );
}

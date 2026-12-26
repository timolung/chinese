// Header avatar: circle with the logged-in profile's initial → /profile.

import { NavLink } from "react-router-dom";
import { useAuth } from "../data/auth.ts";
import { profileLabel } from "../login/profiles.ts";

export function ProfileAvatar({ onClick }: { onClick?: () => void }) {
  const auth = useAuth();
  const initial = auth ? profileLabel(auth.profile).charAt(0).toUpperCase() : "?";
  return (
    <NavLink
      to="/profile"
      onClick={onClick}
      aria-label="Profile"
      data-sound="open"
      className={({ isActive }) =>
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-display text-sm font-medium transition-colors duration-200 " +
        (isActive
          ? "border-accent bg-accent-bg text-accent"
          : "border-accent-border bg-accent-bg/60 text-accent-soft hover:border-accent hover:text-accent")
      }
    >
      {initial}
    </NavLink>
  );
}

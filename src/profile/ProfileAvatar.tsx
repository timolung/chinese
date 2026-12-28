// Header avatar: open the profile page and its account switcher.

import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../data/auth.ts";
import { profileLabel } from "../login/profiles.ts";

export function ProfileAvatar({ onClick }: { onClick?: () => void }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const onProfile = useLocation().pathname.replace(/\/$/, "") === "/profile";
  const initial = auth ? profileLabel(auth.profile).charAt(0).toUpperCase() : "?";
  return (
    <button
      type="button"
      onClick={() => {
        onClick?.();
        navigate("/profile", { replace: onProfile, state: { switchProfile: true } });
      }}
      aria-label="Switch profile"
      aria-haspopup="dialog"
      data-sound="open"
      className="flex size-11 shrink-0 md:size-8 items-center justify-center rounded-full border border-accent-border bg-accent-bg/60 font-display text-sm font-medium text-accent-soft transition-colors duration-200 hover:border-accent hover:text-accent"
    >
      {initial}
    </button>
  );
}

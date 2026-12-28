// Header avatar: circle with the logged-in profile's initial. Opens the login
// popup over the current page, to switch profile.

import { useCallback, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../data/auth.ts";
import { LoginModal } from "../login/LoginModal.tsx";
import { profileLabel } from "../login/profiles.ts";

export function ProfileAvatar({ onClick }: { onClick?: () => void }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const onProfile = useLocation().pathname.replace(/\/$/, "") === "/profile";
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const goToProfile = () => {
    close();
    navigate("/profile");
  };
  const initial = auth ? profileLabel(auth.profile).charAt(0).toUpperCase() : "?";
  return (
    <>
      <button
        type="button"
        onClick={() => {
          onClick?.();
          setOpen(true);
        }}
        aria-label="Switch profile"
        aria-haspopup="dialog"
        data-sound="open"
        className="flex size-11 shrink-0 md:size-8 items-center justify-center rounded-full border border-accent-border bg-accent-bg/60 font-display text-sm font-medium text-accent-soft transition-colors duration-200 hover:border-accent hover:text-accent"
      >
        {initial}
      </button>
      {open ? (
        <LoginModal previous={auth} onClose={close} onGoToProfile={onProfile ? undefined : goToProfile} />
      ) : null}
    </>
  );
}

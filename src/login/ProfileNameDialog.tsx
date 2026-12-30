// Asks for the name of someone's own profile: once, or to change it.

import { useState, type FormEvent } from "react";
import { saveOwnProfileName } from "../data/ownProfileName.ts";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "../ui/BottomBar.tsx";

export function ProfileNameDialog({ now = "", onClose }: { now?: string; onClose?: () => void }) {
  const [typed, setTyped] = useState(now);
  const name = typed.trim();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name) return;
    saveOwnProfileName(name);
    onClose?.();
  };
  return (
    <div className="login-dialog dim fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-name-title"
        onSubmit={submit}
        className="rise w-full max-w-sm space-y-4 rounded-lg border border-border bg-surface p-5 shadow-xl"
      >
        <div>
          <h2 id="profile-name-title" className="font-display text-xl font-medium text-text">
            {now ? "Rename your profile" : "Name your profile"}
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Saved in your Sheet, and only you see it. For the leaderboard, you pick a username
            when you join.
          </p>
        </div>
        <input
          aria-label="Profile name"
          placeholder="Profile name"
          value={typed}
          maxLength={20}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => {
            // Enter picks a word in a Chinese input method. Safari reports only the 229.
            if (e.key === "Enter" && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault();
          }}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          className="min-h-11 w-full rounded-sm border border-border bg-bg px-3 py-2 text-base text-text placeholder:text-text-dim outline-none focus:border-accent-border"
        />
        <div className="flex gap-2">
          {onClose ? (
            <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>
              Cancel
            </button>
          ) : null}
          <button type="submit" disabled={!name} className={PRIMARY_BUTTON}>
            Save
          </button>
        </div>
      </form>
    </div>
  );
}

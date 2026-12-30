// Asks someone with their own profile for a username: once, or to change it. It
// doesn't put them on the leaderboard.

import { useState, type FormEvent } from "react";
import { saveOwnUsername } from "../data/ownUsername.ts";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "../ui/BottomBar.tsx";
import { cleanName, isAllowedName, NAME_RULE } from "./name.ts";

export function UsernameDialog({ now = "", onClose }: { now?: string; onClose?: () => void }) {
  const [typed, setTyped] = useState(now);
  const [refused, setRefused] = useState(false);
  const name = cleanName(typed);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!isAllowedName(name)) return setRefused(true);
    saveOwnUsername(name);
    onClose?.();
  };
  return (
    <div className="login-dialog dim fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="username-title"
        onSubmit={submit}
        className="rise w-full max-w-sm space-y-4 rounded-lg border border-border bg-surface p-5 shadow-xl"
      >
        <div>
          <h2 id="username-title" className="font-display text-xl font-medium text-text">
            {now ? "Change username" : "Choose a username"}
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Saved in your Sheet. Only you see it, unless you join the leaderboard.
          </p>
        </div>
        <input
          aria-label="Username"
          placeholder="Username"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setRefused(false);
          }}
          onKeyDown={(e) => {
            // Enter picks a word in a Chinese input method. Safari reports only the 229.
            if (e.key === "Enter" && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault();
          }}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          className="min-h-11 w-full rounded-sm border border-border bg-bg px-3 py-2 text-base text-text placeholder:text-text-dim outline-none focus:border-accent-border"
        />
        {refused ? <p role="alert" className="text-sm text-[var(--warn)]">{NAME_RULE}</p> : null}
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

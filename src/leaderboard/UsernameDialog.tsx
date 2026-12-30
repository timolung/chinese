// Asks someone with their own profile for a username: once, or to change it. It
// doesn't put them on the leaderboard, but if they are, it changes there too.

import { useState, type FormEvent } from "react";
import { saveOwnUsername } from "../data/ownUsername.ts";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "../ui/BottomBar.tsx";
import { takeName } from "./join.ts";
import { explain } from "./Membership.tsx";
import { cleanName, isAllowedName, NAME_RULE } from "./name.ts";
import { readUsername, type Stats } from "./publicProfile.ts";

export function UsernameDialog({
  now = "",
  stats,
  onClose,
}: {
  now?: string;
  stats?: Stats; // to change it
  onClose?: () => void;
}) {
  const [typed, setTyped] = useState(now);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isMember = readUsername() !== null;
  const name = cleanName(typed);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!isAllowedName(name)) return setProblem(NAME_RULE);
    if (isMember && stats) {
      setBusy(true);
      const answer = await takeName(name, stats);
      setBusy(false);
      const why = answer.result === "done" ? null : explain(answer);
      if (why) return setProblem(why);
    } else saveOwnUsername(name);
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
            {isMember
              ? "It changes on the leaderboard too."
              : "Saved in your Sheet. Only you see it, unless you join the leaderboard."}
          </p>
        </div>
        <input
          aria-label="Username"
          placeholder="Username"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setProblem(null);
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
        {problem ? <p role="alert" className="text-sm text-[var(--warn)]">{problem}</p> : null}
        <div className="flex gap-2">
          {onClose ? (
            <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>
              Cancel
            </button>
          ) : null}
          <button type="submit" disabled={busy || !name} className={PRIMARY_BUTTON}>
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

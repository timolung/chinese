// Asks for the leaderboard's password before a new member picks a name.

import { useEffect, useState, type FormEvent } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "../ui/BottomBar.tsx";
import { tryPassword } from "./joinPassword.ts";

const PROBLEM = {
  wrong_password: "Password incorrect",
  slow_down: "Too many tries. Try again in an hour.",
  cant_check: "The leaderboard can't be reached right now. Try again later.",
};

export function PasswordDialog({ onOk, onClose }: { onOk: () => void; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !password.trim()) return;
    setBusy(true);
    const answer = await tryPassword(password);
    setBusy(false);
    if (answer === "ok") onOk();
    else setProblem(PROBLEM[answer]);
  };

  return (
    <div
      onClick={onClose}
      className="dim fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4"
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="join-title"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="rise w-full max-w-sm space-y-4 rounded-lg border border-border bg-surface p-5 shadow-xl"
      >
        <div>
          <h2 id="join-title" className="font-display text-xl font-medium text-text">
            Join the leaderboard
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Ask the leaderboard's owner for its password. You need it only once.
          </p>
        </div>
        <div className="space-y-1">
          {/* Not type="password": browsers would fill in, or replace, the one for logging in. */}
          <input
            aria-label="Leaderboard password"
            placeholder="Leaderboard password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setProblem("");
            }}
            autoFocus
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="w-full rounded-sm border border-border bg-bg px-3 py-2 text-base text-text placeholder:text-text-dim outline-none focus:border-accent-border"
          />
          {problem ? (
            <p role="alert" className="text-sm text-[var(--warn)]">
              {problem}
            </p>
          ) : null}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>
            Cancel
          </button>
          <button type="submit" disabled={busy || !password.trim()} className={PRIMARY_BUTTON}>
            {busy ? "Checking…" : "Next"}
          </button>
        </div>
      </form>
    </div>
  );
}

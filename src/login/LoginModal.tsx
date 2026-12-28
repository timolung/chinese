// Login popup: pick a profile (or paste a custom backend URL), enter the
// password, verify against the backend, save. When opened while logged in, to
// switch profile (`onClose`), it can be closed, and whoever is logged in stays
// so, without a password, until someone else has logged in.

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { isLoggedIn, setAuth, type Auth, type ProfileId } from "../data/auth.ts";
import { checkAuth } from "../data/sync.ts";
import { resetProgressCache } from "../data/useProgress.ts";
import { dropLeaveGuard } from "../ui/leaveGuard.ts";
import { leaveAccount } from "./leaveAccount.ts";
import { PROFILES, profileLabel } from "./profiles.ts";
import { EyeIcon } from "./EyeIcon.tsx";

function isValidUrl(input: string): boolean {
  try {
    const u = new URL(input);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

const CHIP = "min-h-11 flex-1 rounded-md border px-3 py-2 text-sm transition-colors ";
const CHIP_ON = "border-accent-border bg-accent-bg text-accent-fg";
const CHIP_OFF = "border-border bg-bg text-text-muted hover:text-text";

type Props = {
  previous: Auth | null;
  onClose?: () => void;
  onGoToProfile?: () => void;
};

export function LoginModal({ previous, onClose, onGoToProfile }: Props) {
  const [profile, setProfile] = useState<ProfileId>(
    previous?.profile ?? "timo",
  );
  const [customUrl, setCustomUrl] = useState(
    previous?.profile === "custom" ? previous.url : "",
  );
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    previous && !isLoggedIn(previous)
      ? "Your saved password was rejected. Log in again."
      : null,
  );
  const [shaking, setShaking] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const named = PROFILES.find((p) => p.id === profile);
  const url = named ? named.url : customUrl.trim();
  const hint = named?.hint;
  const urlOk = isValidUrl(url);
  // Not while busy: the new one is logged in just before the page reloads.
  const isCurrent = !!onClose && !busy && isLoggedIn(previous) && url === previous?.url;
  const showProfile = isCurrent && profile === previous?.profile && onGoToProfile;
  const canSubmit = isCurrent || (!busy && urlOk && password.length > 0);

  // Not while checking: it would still switch afterwards.
  const close = busy ? undefined : onClose;
  useEffect(() => {
    if (!close) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    if (isCurrent) return onClose?.();
    setBusy(true);
    setError(null);
    const result = await checkAuth(url, password);
    if (result === "ok") {
      const isOther = previous?.url !== url;
      const switching = isOther && isLoggedIn(previous);
      if (switching) await leaveAccount();
      // Someone else after a rejected password: what is cached here isn't theirs.
      else if (isOther) resetProgressCache();
      setAuth({ profile, url, password });
      if (switching) {
        // The page behind may be in the middle of the other one's session.
        dropLeaveGuard();
        window.location.reload();
      } else onClose?.();
      return;
    }
    setBusy(false);
    setError(
      result === "unauthorized"
        ? "Password incorrect"
        : "Couldn't reach the backend. Check the URL and your connection.",
    );
    setShaking(true);
  }

  const choices: Array<[ProfileId, string]> = [
    ...PROFILES.map((p) => [p.id, p.label] as [ProfileId, string]),
    ["custom", "Custom URL"],
  ];

  // In the body, as a blurred or moving parent would keep it inside itself.
  return createPortal(
    <div
      onClick={close}
      className={
        "login-dialog fixed inset-0 z-[100] flex overflow-y-auto overscroll-contain bg-black/70 p-4" +
        (onClose ? " dim" : "")
      }
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        onAnimationEnd={() => setShaking(false)}
        className={
          "relative m-auto w-full max-w-sm space-y-4 rounded-lg border border-border bg-surface p-5 shadow-xl" +
          (shaking ? " animate-shake" : "")
        }
      >
        {onClose ? (
          <button
            type="button"
            onClick={close}
            disabled={busy}
            aria-label="Close profile popup"
            className="absolute top-2 right-2 grid size-11 place-items-center rounded-md text-xl text-text-muted hover:text-text disabled:opacity-40"
          >
            <span aria-hidden="true">×</span>
          </button>
        ) : null}
        <div className={onClose ? "pr-11" : undefined}>
          <h2 id="login-title" className="font-display text-xl font-medium text-text">
            {onClose ? "Switch profile" : "Log in"}
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            {onClose && previous
              ? `${profileLabel(previous.profile)} stays logged in until someone else logs in.`
              : "Choose whose progress to sync with."}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {choices.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setProfile(id);
                setError(null);
              }}
              className={CHIP + (profile === id ? CHIP_ON : CHIP_OFF)}
            >
              {label}
            </button>
          ))}
        </div>

        {profile === "custom" ? (
          <div className="space-y-1">
            <input
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={customUrl}
              onChange={(e) => {
                setCustomUrl(e.target.value);
                setError(null);
              }}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full rounded-sm border border-border bg-bg px-3 py-2 text-base text-text placeholder:text-text-dim outline-none focus:border-accent-border"
            />
            {customUrl.trim() && !urlOk ? (
              <p className="text-xs text-warn">
                Paste the full URL, including https://.
              </p>
            ) : null}
          </div>
        ) : null}

        {isCurrent ? null : (
          <div className="space-y-1">
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                autoCapitalize="off"
                spellCheck={false}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Password"
                className="w-full rounded-sm border min-h-11 border-border bg-bg py-2 pl-3 pr-11 text-base text-text placeholder:text-text-dim outline-none focus:border-accent-border"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-text-muted hover:text-text"
              >
                {/* Hidden → eye (tap to show); shown → slashed eye (tap to hide). */}
                <EyeIcon slashed={showPassword} />
              </button>
            </div>
            {hint ? <p className="text-xs text-text-dim">{hint}</p> : null}
            {error ? <p className="text-sm text-[var(--warn)]">{error}</p> : null}
          </div>
        )}

        <div className="flex gap-2">
          {onClose && !isCurrent ? (
            <button
              type="button"
              onClick={close}
              disabled={busy}
              className="min-h-11 flex-1 rounded-md border border-border py-2.5 text-sm font-medium text-text hover:text-accent disabled:opacity-40"
            >
              Cancel
            </button>
          ) : null}
          <button
            type="submit"
            disabled={!canSubmit}
            className="min-h-11 flex-1 rounded-md border border-accent-border bg-accent-bg py-2.5 text-sm font-medium text-accent-fg disabled:opacity-40"
          >
            {isCurrent && previous
              ? `Continue as ${profileLabel(previous.profile)}`
              : busy
                ? "Checking…"
                : "Log in"}
          </button>
        </div>
        {showProfile ? (
          <button
            type="button"
            onClick={onGoToProfile}
            className="min-h-11 w-full rounded-md border border-border px-4 text-sm font-medium text-text hover:text-accent"
          >
            Go to profile
          </button>
        ) : null}
      </form>
    </div>,
    document.body,
  );
}

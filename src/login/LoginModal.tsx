// Non-dismissible login popup: pick a profile (or paste a custom
// backend URL), enter the password, verify against the backend, save.

import { useState, type FormEvent } from "react";
import { setAuth, type Auth, type ProfileId } from "../data/auth.ts";
import { checkAuth } from "../data/sync.ts";
import { resetProgressCache } from "../data/useProgress.ts";
import { PROFILES } from "./profiles.ts";
import { EyeIcon } from "./EyeIcon.tsx";

function isValidUrl(input: string): boolean {
  try {
    const u = new URL(input);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

const CHIP = "flex-1 rounded-md border px-3 py-2 text-sm transition-colors ";
const CHIP_ON = "border-accent-border bg-accent-bg text-accent-fg";
const CHIP_OFF = "border-border bg-bg text-text-muted hover:text-text";

export function LoginModal({ previous }: { previous: Auth | null }) {
  const [profile, setProfile] = useState<ProfileId>(
    previous?.profile ?? "timo",
  );
  const [customUrl, setCustomUrl] = useState(
    previous?.profile === "custom" ? previous.url : "",
  );
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    previous ? "Your saved password was rejected. Log in again." : null,
  );
  const [shaking, setShaking] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const named = PROFILES.find((p) => p.id === profile);
  const url = named ? named.url : customUrl.trim();
  const hint = named?.hint;
  const urlOk = isValidUrl(url);
  const canSubmit = !busy && urlOk && password.length > 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    const result = await checkAuth(url, password);
    setBusy(false);
    if (result === "ok") {
      // Someone else after a rejected password: what is cached here isn't theirs.
      if (previous?.url !== url) resetProgressCache();
      setAuth({ profile, url, password });
      return;
    }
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

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4">
      <form
        onSubmit={submit}
        onAnimationEnd={() => setShaking(false)}
        className={
          "w-full max-w-sm space-y-4 rounded-lg border border-border bg-surface p-5 shadow-xl" +
          (shaking ? " animate-shake" : "")
        }
      >
        <div>
          <h2 className="font-display text-xl font-medium text-text">Log in</h2>
          <p className="mt-1 text-sm text-text-muted">
            Choose whose progress to sync with.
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
              className="w-full rounded-sm border border-border bg-bg py-2 pl-3 pr-10 text-base text-text placeholder:text-text-dim outline-none focus:border-accent-border"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-text-muted hover:text-text"
            >
              {/* Hidden → eye (tap to show); shown → slashed eye (tap to hide). */}
              <EyeIcon slashed={showPassword} />
            </button>
          </div>
          {hint ? <p className="text-xs text-text-dim">{hint}</p> : null}
          {error ? <p className="text-sm text-[var(--warn)]">{error}</p> : null}
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full rounded-md border border-accent-border bg-accent-bg py-2.5 text-sm font-medium text-accent-fg disabled:opacity-40"
        >
          {busy ? "Checking…" : "Log in"}
        </button>
      </form>
    </div>
  );
}

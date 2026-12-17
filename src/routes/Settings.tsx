// Settings. Right now a single setting: the per-browser override for
// the sync backend URL. Saving a different URL flushes pending writes
// to the previous target, clears the cached password, and drops the
// in-memory progress cache — see useProfile for the mechanics.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useProfile } from "../settings/useProfile.ts";
import { getSheetsUrl } from "../data/sync.ts";

function isValidUrl(input: string): boolean {
  try {
    new URL(input);
    return true;
  } catch {
    return false;
  }
}

export function Settings() {
  const { sheetsUrl: override, setSheetsUrl, clear } = useProfile();
  const [draft, setDraft] = useState(override);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Keep the draft in sync when the stored override changes from
  // another tab or route.
  useEffect(() => {
    setDraft(override);
  }, [override]);

  const active = getSheetsUrl();
  const sourceLabel = override.length > 0 ? "custom" : "default";

  async function handleSave() {
    setError(null);
    setNotice(null);
    const trimmed = draft.trim();
    if (trimmed && !isValidUrl(trimmed)) {
      setError("That doesn't look like a valid URL. Paste the full endpoint, including https://.");
      return;
    }
    setBusy(true);
    try {
      await setSheetsUrl(trimmed);
      setNotice(
        trimmed.length > 0
          ? "Saved. This browser will now sync against the custom URL."
          : "Cleared. This browser will use the default URL.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleClear() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await clear();
      setDraft("");
      setNotice("Cleared. This browser will use the default URL.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Per-browser preferences. Nothing here leaves this device.
        </p>
      </div>

      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <header className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium text-text">
            Sync backend
          </h2>
          <span
            className={
              "rounded-sm px-1.5 py-0.5 text-[11px] uppercase tracking-wide " +
              (sourceLabel === "custom"
                ? "bg-accent-bg text-sage-200"
                : "bg-surface-raised text-text-muted")
            }
          >
            {sourceLabel}
          </span>
        </header>
        <p className="text-xs text-text-muted">
          Paste the endpoint URL of your own sync backend to use your own
          progress store. Leave blank to use the default.
        </p>
        <div className="space-y-1">
          <label htmlFor="sheetsUrl" className="text-xs text-text-dim">
            Currently active: <span className="break-all text-text-muted">{active || "(none — running local-only)"}</span>
          </label>
          <input
            id="sheetsUrl"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
              setNotice(null);
            }}
            placeholder="https://script.google.com/..."
            className="w-full rounded-sm border border-border bg-bg px-3 py-2 text-sm text-text placeholder:text-text-dim"
          />
          {error ? (
            <p className="text-xs text-warn">{error}</p>
          ) : null}
          {notice && !error ? (
            <p className="text-xs text-accent">{notice}</p>
          ) : null}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={busy || draft.trim() === override}
            className="rounded-sm bg-accent px-3 py-1.5 text-sm font-medium text-accent-fg disabled:opacity-40"
          >
            {busy ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={busy || override.length === 0}
            className="rounded-sm border border-border px-3 py-1.5 text-sm text-text disabled:opacity-40"
          >
            Clear and use default
          </button>
        </div>
      </section>

      <div className="pt-2 text-xs text-text-dim">
        <Link to="/" className="text-text-muted underline">
          ← Home
        </Link>
      </div>
    </div>
  );
}

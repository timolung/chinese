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
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Per-browser preferences. Nothing here leaves this device.
        </p>
      </div>

      <section className="space-y-3 rounded-lg border border-neutral-800 bg-neutral-950 p-4">
        <header className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium text-neutral-200">
            Sync backend
          </h2>
          <span
            className={
              "rounded px-1.5 py-0.5 text-[11px] uppercase tracking-wide " +
              (sourceLabel === "custom"
                ? "bg-sky-900/60 text-sky-200"
                : "bg-neutral-800 text-neutral-300")
            }
          >
            {sourceLabel}
          </span>
        </header>
        <p className="text-xs text-neutral-400">
          Paste the endpoint URL of your own sync backend to use your own
          progress store. Leave blank to use the default.
        </p>
        <div className="space-y-1">
          <label htmlFor="sheetsUrl" className="text-xs text-neutral-500">
            Currently active: <span className="break-all text-neutral-300">{active || "(none — running local-only)"}</span>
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
            className="w-full rounded border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-600"
          />
          {error ? (
            <p className="text-xs text-red-400">{error}</p>
          ) : null}
          {notice && !error ? (
            <p className="text-xs text-emerald-400">{notice}</p>
          ) : null}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={busy || draft.trim() === override}
            className="rounded bg-neutral-100 px-3 py-1.5 text-sm font-medium text-neutral-900 disabled:opacity-40"
          >
            {busy ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={busy || override.length === 0}
            className="rounded border border-neutral-700 px-3 py-1.5 text-sm text-neutral-300 disabled:opacity-40"
          >
            Clear and use default
          </button>
        </div>
      </section>

      <div className="pt-2 text-xs text-neutral-500">
        <Link to="/" className="underline hover:text-neutral-300">
          ← Home
        </Link>
      </div>
    </div>
  );
}

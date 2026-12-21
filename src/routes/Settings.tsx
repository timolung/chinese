// Settings. Per-browser preferences: sound backend, sync backend URL,
// and setup notes for users bringing their own backend.
//
// Saving a different sync URL flushes pending writes to the previous
// target, clears the cached password, and drops the in-memory
// progress cache — see useProfile for the mechanics.

import { useEffect, useState } from "react";
import { SoundSetting } from "../settings/SoundSetting.tsx";
import { Link } from "react-router-dom";
import { useProfile } from "../settings/useProfile.ts";
import {
  setShowFrontHints,
  useReviewPrefs,
} from "../settings/useReviewPrefs.ts";
import { getSheetsUrl } from "../data/sync.ts";

function isValidUrl(input: string): boolean {
  try {
    new URL(input);
    return true;
  } catch {
    return false;
  }
}

const BACKEND_TEMPLATE_URL =
  "https://docs.google.com/spreadsheets/d/16nwWRbFlkDiuLfUH8KJnMlvUxc9TZi3HDdZGjOw-3fk/edit?usp=sharing";

export function Settings() {
  const { sheetsUrl: override, setSheetsUrl, clear } = useProfile();
  const { showFrontHints } = useReviewPrefs();
  const [draft, setDraft] = useState(override);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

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

      <SoundSetting />

      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <header className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium text-text">Sync backend</h2>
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

      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <header className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium text-text">Review</h2>
          <span
            className={
              "rounded-sm px-1.5 py-0.5 text-[11px] uppercase tracking-wide " +
              (showFrontHints
                ? "bg-accent-bg text-sage-200"
                : "bg-surface-raised text-text-muted")
            }
          >
            {showFrontHints ? "on" : "off"}
          </span>
        </header>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm text-text">Front-of-card hints</p>
            <p className="text-xs text-text-muted">
              Show a sound button and a pinyin peek on the card before you
              flip it. Turn off for a bare character.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showFrontHints}
            aria-label="Toggle front-of-card hints"
            onClick={() => setShowFrontHints(!showFrontHints)}
            className={
              "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 " +
              (showFrontHints
                ? "border-accent-border bg-accent-bg"
                : "border-border bg-surface-raised")
            }
          >
            <span
              className={
                "inline-block h-4 w-4 transform rounded-full transition-transform duration-150 " +
                (showFrontHints
                  ? "translate-x-6 bg-accent"
                  : "translate-x-1 bg-text-muted")
              }
            />
          </button>
        </div>
      </section>

      <section className="space-y-2 rounded-lg border border-border bg-surface p-4">
        <h2 className="text-sm font-medium text-text">
          Set up your own backend
        </h2>
        <p className="text-xs text-text-muted">
          Copy the template Sheet, deploy it as a Web App from the Apps Script
          editor (Extensions → Apps Script → Deploy → New deployment →
          Execute as "Me", access "Anyone"), then paste the resulting
          <code className="mx-1 rounded-sm bg-surface-raised px-1 py-0.5 text-[11px] text-text">
            /exec
          </code>
          URL above.
        </p>
        <a
          href={BACKEND_TEMPLATE_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-xs text-accent underline"
        >
          Open template Sheet →
        </a>
      </section>

      <p className="text-xs text-text-dim">
        Example sentences and audio from{" "}
        <a
          href="https://github.com/no7z/hsk-sentences-audio"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          no7z/hsk-sentences-audio
        </a>{" "}
        (CC-BY-SA 4.0).
      </p>

      <div className="pt-2 text-xs text-text-dim">
        <Link to="/" className="text-text-muted underline">
          ← Home
        </Link>
      </div>
    </div>
  );
}

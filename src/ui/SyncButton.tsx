// How syncing the progress goes, in the header and on Profile. Tapping triggers a push
// of any pending writes and a pull from the sheet.

import { useEffect, useState } from "react";
import {
  syncProgressNow,
  useSyncStatus,
  type SyncStatus,
} from "../data/useProgress.ts";

function timeAgo(ms: number): string {
  if (ms < 0) return "just now";
  const s = Math.floor(ms / 1000);
  if (s < 10) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

type View = {
  label: string;
  tone: "ok" | "warn" | "err";
  title: string;
};

function viewFor(status: SyncStatus, now: number): View {
  if (status.syncing)
    return { label: "Syncing…", tone: "ok", title: "Syncing with sheet" };
  if (status.error) {
    const msg = status.error.message || "Sync error";
    return {
      label: "Retry",
      tone: "err",
      title: `${msg}. Tap to retry.`,
    };
  }
  if (status.storageFull) {
    return {
      label: "Storage full",
      tone: "err",
      title:
        "This browser is out of space, so new answers are only kept once synced. Tap to sync now.",
    };
  }
  if (status.pending > 0) {
    return {
      label: `${status.pending} unsynced`,
      tone: "warn",
      title: "Tap to push pending changes now",
    };
  }
  if (status.lastReconcileAt > 0) {
    const ago = timeAgo(now - status.lastReconcileAt);
    return { label: `Synced ${ago}`, tone: "ok", title: "Tap to re-sync" };
  }
  return { label: "Sync", tone: "ok", title: "Tap to sync with sheet" };
}

const toneClass = {
  ok: "text-text-muted hover:text-accent",
  warn: "text-[var(--highlight)] hover:text-[var(--highlight)]",
  err: "text-[var(--warn)] hover:text-[var(--warn)]",
};

export function SyncButton({ className = "rounded-sm px-2 py-1" }: { className?: string }) {
  const status = useSyncStatus();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const { label, tone, title } = viewFor(status, now);

  return (
    <button
      type="button"
      onClick={() => {
        void syncProgressNow();
      }}
      title={title}
      aria-label={title}
      disabled={status.syncing}
      className={
        className +
        " whitespace-nowrap text-xs transition-colors duration-200 disabled:opacity-60 " +
        toneClass[tone]
      }
    >
      {label}
    </button>
  );
}

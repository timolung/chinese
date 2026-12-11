// Temporary scratch page to verify the Apps Script wiring end-to-end.
// Writes a throwaway row to the `progress` sheet with id "sync-check".

import { useState } from "react";
import { useWrite } from "../data/WriteProvider.tsx";
import { fetchProgress, writeProgress, hasSheetsUrl } from "../data/sync.ts";

export function SyncCheck() {
  const withPassword = useWrite();
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const append = (line: string) =>
    setLog((l) => [...l, `${new Date().toLocaleTimeString()}  ${line}`]);

  async function run() {
    setBusy(true);
    setLog([]);
    try {
      if (!hasSheetsUrl()) {
        append("VITE_SHEETS_URL not configured");
        return;
      }
      append("GET progress …");
      const before = await fetchProgress();
      append(`GET ok. ${Object.keys(before).length} row(s) present.`);

      append("writing sync-check row …");
      const row = {
        id: "sync-check",
        starred: true,
        status: "learning" as const,
        ease: 2.5,
        interval_days: 1,
        reps: 1,
        due: new Date().toISOString(),
        last_reviewed: new Date().toISOString(),
        review_count: 1,
        correct_count: 1,
      };
      const result = await withPassword((pw) => writeProgress(row, pw));
      if (result === null) {
        append("write cancelled");
        return;
      }
      append("write ok");

      append("GET progress again …");
      const after = await fetchProgress();
      const check = after["sync-check"];
      if (check) {
        append(`round-trip ok — sync-check.status = ${String(check.status)}`);
      } else {
        append("row written but not readable back — check the sheet");
      }
    } catch (err) {
      append(
        `error: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Sync check</h1>
        <p className="text-sm text-neutral-400">
          Verifies that reads + writes to the Apps Script backend work.
          Writes a single throwaway row with id <code>sync-check</code>.
        </p>
      </div>
      <button
        onClick={run}
        disabled={busy}
        className="rounded bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900 disabled:opacity-40"
      >
        {busy ? "Running…" : "Run"}
      </button>
      <pre className="rounded border border-neutral-800 bg-neutral-950 p-3 text-xs text-neutral-300">
        {log.join("\n") || "—"}
      </pre>
    </div>
  );
}

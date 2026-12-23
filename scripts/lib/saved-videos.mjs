// Read the owner's saved (starred) video ids from the progress backend
// (Apps Script web app).
// Saved videos are "video:<id>" rows with starred=true.
//
// URL: $SHEETS_URL if set, else VITE_SHEETS_URL from the committed .env
// (the same backend the deployed site uses). Password: $SHEETS_PASSWORD,
// a repository secret in GitHub Actions.
//
// Returns a Set of feed entry ids, or null if the backend could not be
// read — callers must then treat every video as potentially saved.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PREFIX = "video:";

export function sheetsUrl(repoRoot) {
  if (process.env.SHEETS_URL) return process.env.SHEETS_URL;
  const envPath = join(repoRoot, ".env");
  if (!existsSync(envPath)) return "";
  const m = readFileSync(envPath, "utf8").match(/^VITE_SHEETS_URL=(.+)$/m);
  return m ? m[1].trim() : "";
}

export async function fetchSavedVideoIds(url, password = process.env.SHEETS_PASSWORD) {
  if (!url || !password) return null;
  try {
    const resp = await fetch(url, {
      method: "POST",
      body: JSON.stringify({ action: "read", password }),
    });
    const body = await resp.json();
    if (!body?.ok || typeof body.data !== "object") return null;
    const ids = new Set();
    for (const [key, row] of Object.entries(body.data)) {
      if (key.startsWith(PREFIX) && row?.starred) ids.add(key.slice(PREFIX.length));
    }
    return ids;
  } catch {
    return null;
  }
}

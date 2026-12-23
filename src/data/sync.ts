// Client for the Apps Script backend (progress only; enrichment is
// static in data/enrichment.json). Reads, writes and the login check are
// all password-gated POSTs. URL + password come from the login
// (src/data/auth.ts).

import type { ProgressRow } from "./types.ts";
import { clearPassword, getAuth } from "./auth.ts";

type Envelope<T> = { ok: true; data: T } | {
  ok: false;
  error: string;
  code?: string;
};

export function getSheetsUrl(): string {
  return getAuth()?.url ?? "";
}

// null = not logged in.
export function getCachedPassword(): string | null {
  return getAuth()?.password ?? null;
}

export function clearCachedPassword(): void {
  clearPassword();
}

async function call<T>(
  url: string,
  action: "auth" | "read" | "progress",
  password: string,
  data?: unknown,
): Promise<T> {
  // text/plain body avoids a CORS preflight Apps Script can't answer.
  const resp = await fetch(url, {
    method: "POST",
    redirect: "follow",
    body: JSON.stringify({ action, password, data }),
  });
  const body = (await resp.json()) as Envelope<T>;
  if (!body.ok) {
    if (body.code === "unauthorized") throw new WriteUnauthorizedError();
    throw new Error(body.error);
  }
  return body.data;
}

// Login check against an arbitrary backend (before anything is saved).
export async function checkAuth(
  url: string,
  password: string,
): Promise<"ok" | "unauthorized" | "error"> {
  try {
    await call(url, "auth", password);
    return "ok";
  } catch (err) {
    return err instanceof WriteUnauthorizedError ? "unauthorized" : "error";
  }
}

export async function fetchProgress(): Promise<Record<string, ProgressRow>> {
  const url = getSheetsUrl();
  const password = getCachedPassword();
  if (!url || password === null) throw new Error("not logged in");
  return call(url, "read", password);
}

export class WriteUnauthorizedError extends Error {
  constructor() {
    super("unauthorized");
  }
}

export async function writeProgress(
  rows: ProgressRow | ProgressRow[],
  password: string,
): Promise<void> {
  const url = getSheetsUrl();
  if (!url) throw new Error("not logged in");
  await call(url, "progress", password, rows);
}

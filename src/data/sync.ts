// Client for the Apps Script backend. Reads are public; writes require
// the user's write password, prompted once per device and cached in
// localStorage.

import type { Enrichment, ProgressRow } from "./types.ts";
import { getProfileSheetsUrl } from "../settings/useProfile.ts";

const DEFAULT_SHEETS_URL = import.meta.env.VITE_SHEETS_URL as
  | string
  | undefined;
const PASSWORD_KEY = "write_password_v1";

type Envelope<T> = { ok: true; data: T } | {
  ok: false;
  error: string;
  code?: string;
};

// Profile override > compiled env default > empty (local-only mode).
// Read at call-time so a Settings save takes effect without reload.
export function getSheetsUrl(): string {
  const override = getProfileSheetsUrl();
  if (override) return override;
  return DEFAULT_SHEETS_URL ?? "";
}

export function hasSheetsUrl(): boolean {
  return getSheetsUrl().length > 0;
}

export function getCachedPassword(): string | null {
  try {
    return localStorage.getItem(PASSWORD_KEY);
  } catch {
    return null;
  }
}

export function setCachedPassword(pw: string): void {
  try {
    localStorage.setItem(PASSWORD_KEY, pw);
  } catch {
    /* ignore */
  }
}

export function clearCachedPassword(): void {
  try {
    localStorage.removeItem(PASSWORD_KEY);
  } catch {
    /* ignore */
  }
}

async function get<T>(action: "enrichment" | "progress"): Promise<T> {
  const base = getSheetsUrl();
  if (!base) throw new Error("sync URL not configured");
  const url = `${base}?action=${action}`;
  const resp = await fetch(url, { redirect: "follow" });
  const body = (await resp.json()) as Envelope<T>;
  if (!body.ok) throw new Error(body.error);
  return body.data;
}

export async function fetchEnrichment(): Promise<
  Record<string, Enrichment>
> {
  return get<Record<string, Enrichment>>("enrichment");
}

export async function fetchProgress(): Promise<Record<string, ProgressRow>> {
  return get<Record<string, ProgressRow>>("progress");
}

export class WriteUnauthorizedError extends Error {
  constructor() {
    super("write unauthorized");
  }
}

export class WriteLockedOutError extends Error {
  constructor() {
    super("write locked out (rate limit)");
  }
}

async function post(
  action: "enrichment" | "progress",
  data: unknown,
  password: string,
): Promise<void> {
  const url = getSheetsUrl();
  if (!url) throw new Error("sync URL not configured");
  const resp = await fetch(url, {
    method: "POST",
    redirect: "follow",
    body: JSON.stringify({ action, password, data }),
  });
  const body = (await resp.json()) as Envelope<unknown>;
  if (!body.ok) {
    if (body.code === "unauthorized") throw new WriteUnauthorizedError();
    if (body.code === "locked") throw new WriteLockedOutError();
    throw new Error(body.error);
  }
}

export async function writeEnrichment(
  rows: Enrichment | Enrichment[],
  password: string,
): Promise<void> {
  return post("enrichment", rows, password);
}

export async function writeProgress(
  rows: ProgressRow | ProgressRow[],
  password: string,
): Promise<void> {
  return post("progress", rows, password);
}

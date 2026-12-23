// Login state: which backend this browser syncs with and its password.
// One localStorage key so URL and password can never disagree.
// Logged in ⇔ a url and a password are both stored.

import { useEffect, useState } from "react";

export type ProfileId = "timo" | "shay" | "demo" | "custom";

export type Auth = {
  profile: ProfileId;
  url: string;
  password: string | null; // null = cleared after a rejected password
};

const KEY = "auth.v1";
const LEGACY_KEYS = ["profile.v1", "write_password_v1"];

let state: Auth | null | undefined; // undefined = not loaded yet
const subs = new Set<() => void>();
let stored: string | null = null; // what this tab last read or wrote

function readStored(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

// Another tab logged in or out. This one still holds the old account's
// progress, so it must reload before saving anything more.
export function reloadIfSwitchedElsewhere(): boolean {
  if (state === undefined || readStored() === stored) return false;
  window.location.reload();
  return true;
}

if (typeof window !== "undefined")
  window.addEventListener("storage", reloadIfSwitchedElsewhere);

function load(): Auth | null {
  try {
    for (const k of LEGACY_KEYS) localStorage.removeItem(k);
    const raw = (stored = localStorage.getItem(KEY));
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<Auth>;
    if (typeof p.url !== "string" || !p.url) return null;
    return {
      profile: (p.profile ?? "custom") as ProfileId,
      url: p.url,
      password: typeof p.password === "string" ? p.password : null,
    };
  } catch {
    return null;
  }
}

function write(next: Auth | null) {
  state = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  stored = readStored();
  for (const s of subs) s();
}

export function getAuth(): Auth | null {
  if (state === undefined) state = load();
  return state;
}

export function isLoggedIn(a: Auth | null = getAuth()): boolean {
  return !!a && !!a.url && a.password !== null;
}

export function setAuth(next: { profile: ProfileId; url: string; password: string }): void {
  write({ ...next });
}

// Rejected password: keep url/profile so the login popup can preselect.
export function clearPassword(): void {
  const a = getAuth();
  if (a) write({ ...a, password: null });
}

export function logout(): void {
  write(null);
}

export function subscribeAuth(fn: () => void): () => void {
  subs.add(fn);
  return () => void subs.delete(fn);
}

export function useAuth(): Auth | null {
  const [, bump] = useState(0);
  useEffect(() => subscribeAuth(() => bump((n) => n + 1)), []);
  return getAuth();
}

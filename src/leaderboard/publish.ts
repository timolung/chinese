// Brings the leaderboard in line with your saved username and totals: send
// them to your own backend, ask the leaderboard to read them there, then
// settle or undo a new name, depending on its answer.

import { useSyncExternalStore } from "react";
import { isLoggedIn } from "../data/auth.ts";
import { getSheetsUrl } from "../data/sync.ts";
import { flushProgressNow, hasPendingWrites, pullProgress } from "../data/useProgress.ts";
import { refreshBoard, type RefusedCode } from "./api.ts";
import { joinPassword } from "./joinPassword.ts";
import {
  readUsername,
  saveStats,
  saveUsername,
  type Stats,
  type Username,
} from "./publicProfile.ts";

export type Result =
  | { result: "done"; hidden?: boolean }
  | { result: "refused"; code: RefusedCode; name: string }
  | { result: "waiting" } // not sent or not answered; try again later
  | { result: "changed" } // by another device, meanwhile
  | { result: "switched" }; // to another account

const REFUSED: string[] = [
  "name_taken",
  "full",
  "bad_profile",
  "bad_url",
  "old_backend",
  "wrong_password",
];

// What this device last got onto the leaderboard, so nothing is sent again
// until it differs.
const SENT_KEY = "leaderboard.sent.v1";
const sentAs = (url: string, username: Username, stats: Stats) =>
  JSON.stringify([url, username?.name, stats]);

export function needsPublishing(username: Username, stats: Stats): boolean {
  if (!username) return false;
  if (username.joining) return true;
  try {
    return localStorage.getItem(SENT_KEY) !== sentAs(getSheetsUrl(), username, stats);
  } catch {
    return true;
  }
}

function markSent(sent: string) {
  try {
    localStorage.setItem(SENT_KEY, sent);
  } catch {
    /* sent again next time */
  }
}

// The latest answer worth showing on Profile, for the account it was about.
export type Notice = { url: string; result: Result };
let notice: Notice | null = null;
const subs = new Set<() => void>();

function setNotice(next: Notice) {
  notice = next;
  for (const s of subs) s();
}

// About the account logged in.
export const tell = (result: Result) => setNotice({ url: getSheetsUrl(), result });

export function useNotice(): Result | null {
  const latest = useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
    () => notice,
  );
  return latest?.url === getSheetsUrl() ? latest.result : null;
}

// Taking a name and the regular publishing must not overlap.
let last: Promise<unknown> = Promise.resolve();
export function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  const run = last.then(work);
  last = run.catch(() => {});
  return run;
}

// Whether we are still logged in to the account we started with.
export function sameAccount(): () => boolean {
  const url = getSheetsUrl();
  return () => isLoggedIn() && getSheetsUrl() === url;
}

// Inside oneAtATime.
export async function publish(stats: Stats): Promise<Result> {
  const url = getSheetsUrl();
  const same = sameAccount();
  const result = await send(url, same, stats);
  if (same() && (result.result === "done" || result.result === "refused"))
    setNotice({ url, result });
  return result;
}

async function send(url: string, same: () => boolean, stats: Stats): Promise<Result> {
  const username = readUsername();
  if (!username) return { result: "done" };
  const unchanged = () => JSON.stringify(readUsername()) === JSON.stringify(username);

  saveStats(stats);
  await flushProgressNow();
  if (!same()) return { result: "switched" };
  if (hasPendingWrites()) return { result: "waiting" };

  // Only when they asked to join, so whoever the owner removes stays off.
  const password = username.joining && joinPassword();
  const answer = await refreshBoard(url, password || undefined);
  // Not the name we have, or none: another device may have changed it.
  const otherName = answer.name !== undefined && answer.name !== username.name;
  const gone = "status" in answer && answer.status === "removed";
  if (otherName || gone) await pullProgress();
  if (!same()) return { result: "switched" };
  if (otherName || !unchanged()) return { result: "changed" };

  // "removed" for someone who has a name: their sheet has no `data` column.
  const code = "code" in answer ? answer.code : answer.status === "removed" ? "old_backend" : null;
  if (code === null) {
    if (username.joining) saveUsername({ name: username.name });
    const hidden = "status" in answer && answer.status === "hidden";
    // Asked again next time, so Profile can still say it and notice its end.
    if (!hidden) markSent(sentAs(url, username, stats));
    return { result: "done", hidden };
  }
  if (!REFUSED.includes(code)) return { result: "waiting" };
  if (username.joining) {
    // The leaderboard still has the old name, if there was one.
    saveUsername(username.was ? { name: username.was } : null);
    await flushProgressNow();
  }
  return { result: "refused", code: code as RefusedCode, name: username.name };
}

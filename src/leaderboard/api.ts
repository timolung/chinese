// The leaderboard's Apps Script. It is never sent anyone's login password or
// totals: only which backend to read them from.

import { LEADERBOARD_URL } from "./config.ts";
import type { Stats } from "./publicProfile.ts";

export type Member = { name: string; stats: Stats; updated_at: string };

export type RefusedCode =
  | "name_taken"
  | "full"
  | "bad_profile"
  | "bad_url"
  | "old_backend"
  | "wrong_password"; // not listed, so it takes the leaderboard's password
type LaterCode = "unreachable" | "busy" | "slow_down";
// `name` is the one it found in the backend.
export type Answer =
  | { status: "listed" | "removed" | "hidden"; name?: string }
  | { code: RefusedCode | LaterCode; name?: string };

// Above the 20 s the script allows a member's backend.
const TIMEOUT_MS = 45_000;

export async function fetchBoard(): Promise<Member[]> {
  const resp = await fetch(`${LEADERBOARD_URL}?action=list`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await resp.json()) as { ok: boolean; data: Member[] };
  if (!body.ok) throw new Error("leaderboard error");
  return body.data;
}

// A text/plain body, as for the personal backends (see data/sync.ts).
async function post(body: object) {
  const resp = await fetch(LEADERBOARD_URL, {
    method: "POST",
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  return resp.json();
}

export async function checkPassword(
  password: string,
): Promise<"ok" | "wrong_password" | "slow_down" | "cant_check"> {
  try {
    const { ok, code } = await post({ action: "check_password", password });
    if (ok) return "ok";
    return code === "wrong_password" || code === "slow_down" ? code : "cant_check";
  } catch {
    return "cant_check";
  }
}

// `password` is the leaderboard's, for someone new.
export async function refreshBoard(url: string, password?: string): Promise<Answer> {
  try {
    const { ok, data, ...error } = await post({ action: "refresh", url, password });
    return ok ? data : error;
  } catch {
    return { code: "unreachable" };
  }
}

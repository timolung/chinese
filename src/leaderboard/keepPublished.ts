// Publishes changed totals by itself, at most every two minutes, and finishes
// whatever was cut off earlier. Also gets those who log in with a name on the
// leaderboard. Quiet: studying never notices a failure.

import { getSheetsUrl } from "../data/sync.ts";
import { joinAs } from "./join.ts";
import { needsPublishing, oneAtATime, publish } from "./publish.ts";
import { readUsername, type Stats } from "./publicProfile.ts";

const START_MS = 5_000; // lets the app open first
const GAP_MS = 2 * 60_000;
// Longer, as the leaderboard looks up only so many newcomers an hour.
const RETRY_MS = 5 * 60_000;

let latest: Stats | null = null;
let loginName = "";
let timer: ReturnType<typeof setTimeout> | undefined;
let running = false;
let notBefore = Date.now() + START_MS;
let paused = ""; // hidden or refused: no use until the name changes

const username = () => JSON.stringify([getSheetsUrl(), readUsername()]);
const hasWork = (stats: Stats) =>
  readUsername() ? needsPublishing(readUsername(), stats) : loginName !== "";

// Call whenever the totals or the username change. null: not ready (logged
// out, or progress hasn't loaded), so nothing may be published. `login` is the
// name logged in with, "" for a custom URL.
export function keepPublished(stats: Stats | null, login = ""): void {
  latest = stats;
  loginName = login;
  schedule();
}

function schedule() {
  clearTimeout(timer);
  if (paused !== username()) paused = "";
  if (running || !latest || paused) return;
  if (!hasWork(latest)) return;
  timer = setTimeout(run, Math.max(0, notBefore - Date.now()));
}

async function run() {
  running = true;
  try {
    const before = username();
    const done = readUsername()
      ? await oneAtATime(async () =>
          // Taking a name may have just done it.
          latest && needsPublishing(readUsername(), latest) ? publish(latest) : null,
        )
      : await joinAs(loginName, latest!);
    if (done) {
      const later = done.result === "waiting" || done.result === "cant_check";
      notBefore = Date.now() + (later ? RETRY_MS : GAP_MS);
      const useless = done.result === "refused" || (done.result === "done" && done.hidden);
      paused = useless && username() === before ? before : "";
    }
  } catch {
    notBefore = Date.now() + RETRY_MS;
  }
  running = false;
  schedule();
}

// Free fallback via the local python script (youtube-transcript-api).
// Rarely works from GHA datacenter IPs anymore, but worth trying first:
// when it does work it costs zero paid-tier quota.

import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const PY_SCRIPT = join(HERE, "..", "..", "youtube_transcript.py");

export async function tryYoutubeApi(youtubeId) {
  let out;
  try {
    out = execFileSync("python3", [PY_SCRIPT, youtubeId], {
      encoding: "utf8",
      maxBuffer: 50 * 1024 * 1024,
      timeout: 60_000,
    });
  } catch {
    return { ok: false, reason: "python-error" };
  }
  const line = out.trim().split("\n").pop();
  try {
    return JSON.parse(line);
  } catch {
    return { ok: false, reason: "python-error" };
  }
}

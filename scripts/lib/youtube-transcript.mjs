// Node wrapper around scripts/youtube_transcript.py. Spawns Python,
// parses the one-line JSON result. Keeps the main pipeline in Node
// while delegating the fiddly innertube/caption-signature handling to
// youtube-transcript-api, which handles it correctly where our raw
// VTT fetch comes back 200/empty.

import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const PY_SCRIPT = join(REPO_ROOT, "scripts", "youtube_transcript.py");

// Returns { ok: true, lang, auto, cues: [{from_ms,to_ms,text}, ...] }
// or     { ok: false, reason }
export function fetchTranscript(youtubeId) {
  const out = execFileSync("python3", [PY_SCRIPT, youtubeId], {
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
    timeout: 60_000,
  });
  const line = out.trim().split("\n").pop();
  return JSON.parse(line);
}

// Reshape the python cues into the whisper-style { transcription: [
//   { offsets: {from,to}, text } ] } object that tokenizeSegments consumes.
export function toWhisperShape(cues) {
  return {
    transcription: cues.map((c) => ({
      offsets: { from: c.from_ms, to: c.to_ms },
      text: c.text,
    })),
  };
}

// Fallback caption source: grab YouTube's own CC via yt-dlp and reshape it
// into the same { transcription: [{ offsets:{from,to}, text }] } object that
// whisper.cpp produces, so the existing tokenizeSegments() can consume it
// unchanged.
//
// Used when audio-stream download is blocked but the timedtext endpoint
// still serves. Caller supplies the lang/auto pair chosen upstream via
// pickZhSubtitle().

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { YT_DLP_EXTRACTOR_ARGS } from "./transcribe-and-tokenize.mjs";

// HH:MM:SS.mmm or MM:SS.mmm → milliseconds
function tsToMs(ts) {
  const parts = ts.split(":").map(Number);
  let h = 0,
    m = 0,
    s = 0;
  if (parts.length === 3) [h, m, s] = parts;
  else if (parts.length === 2) [m, s] = parts;
  else s = parts[0];
  return Math.round((h * 3600 + m * 60 + s) * 1000);
}

// yt-dlp emits VTT; auto-generated cues often contain overlap/duplicate text
// (karaoke-style). Strip cue-level inline <...> timing tags and collapse
// consecutive identical lines.
function cleanCueText(raw) {
  return raw
    .replace(/<[^>]+>/g, "")
    .replace(/&lrm;|&rlm;/g, "")
    .replace(/\r/g, "")
    .trim();
}

export function parseVtt(vtt) {
  const lines = vtt.split("\n");
  const segments = [];
  let lastEmittedText = "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = /^\s*(\d{1,2}:\d{2}(?::\d{2})?\.\d{3})\s+-->\s+(\d{1,2}:\d{2}(?::\d{2})?\.\d{3})/.exec(
      line,
    );
    if (!m) continue;
    const from = tsToMs(m[1]);
    const to = tsToMs(m[2]);
    const buf = [];
    while (++i < lines.length && lines[i].trim() !== "") {
      buf.push(lines[i]);
    }
    const text = cleanCueText(buf.join(" "));
    if (!text) continue;
    if (text === lastEmittedText) continue;
    lastEmittedText = text;
    segments.push({ offsets: { from, to }, text });
  }
  return segments;
}

// Download the chosen subtitle track to a temp file and parse it. Returns
// whisper-shape { transcription } or throws.
export function fetchVttSegments(url, youtubeId, pick) {
  const base = join(tmpdir(), `${youtubeId}-sub`);
  // Clean stale files from a previous attempt
  cleanupSubs(base);

  const args = [
    "--skip-download",
    "--no-warnings",
    pick.auto ? "--write-auto-sub" : "--write-sub",
    "--sub-lang",
    pick.lang,
    "--sub-format",
    "vtt",
    "-o",
    `${base}.%(ext)s`,
    ...YT_DLP_EXTRACTOR_ARGS,
    url,
  ];
  execFileSync("yt-dlp", args, { stdio: ["ignore", "inherit", "inherit"] });

  const dir = tmpdir();
  const prefix = `${youtubeId}-sub`;
  const matches = readdirSync(dir).filter(
    (f) => f.startsWith(prefix) && f.endsWith(".vtt"),
  );
  if (matches.length === 0) {
    throw new Error(`no VTT produced for ${youtubeId} (lang=${pick.lang})`);
  }
  const vttPath = join(dir, matches[0]);
  const vtt = readFileSync(vttPath, "utf8");
  const segments = parseVtt(vtt);
  cleanupSubs(base);
  if (segments.length === 0) {
    throw new Error(`empty VTT after parse for ${youtubeId}`);
  }
  return { transcription: segments };
}

function cleanupSubs(base) {
  const dir = tmpdir();
  const prefix = base.split("/").pop();
  try {
    for (const f of readdirSync(dir)) {
      if (f.startsWith(prefix)) {
        try {
          unlinkSync(join(dir, f));
        } catch {
          // tolerated
        }
      }
    }
  } catch {
    // tolerated
  }
}

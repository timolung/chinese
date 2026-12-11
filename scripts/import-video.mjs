#!/usr/bin/env node
// Owner's manual import tool. Pulls one YouTube video, runs the
// whisper+jieba+CEDICT pipeline (via scripts/lib/transcribe-and-tokenize),
// writes data/captions/<id>.json, and appends to data/videos.json.
//
// Usage:
//   node scripts/import-video.mjs <youtube_url> \
//     --section=<name> \
//     --title-en="English title" \
//     [--hsk-floor=1] [--dry-run] [--force]

import {
  readFileSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  transcribeAndTokenize,
  writeCaptions,
} from "./lib/transcribe-and-tokenize.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const VIDEOS_JSON = join(REPO_ROOT, "data", "videos.json");

function parseArgs(argv) {
  const positional = [];
  const opts = {};
  for (const a of argv) {
    if (a.startsWith("--")) {
      const [k, ...v] = a.slice(2).split("=");
      opts[k] = v.length ? v.join("=") : true;
    } else {
      positional.push(a);
    }
  }
  return { positional, opts };
}

const { positional, opts } = parseArgs(process.argv.slice(2));
if (positional.length < 1) {
  console.error(
    'Usage: node scripts/import-video.mjs <youtube_url> --section=<name> --title-en="..." [--hsk-floor=1] [--dry-run] [--force]',
  );
  process.exit(2);
}
const url = positional[0];
const dryRun = !!opts["dry-run"];
const force = !!opts.force;
const section = opts.section;
const titleEn = opts["title-en"];
const hskFloor = parseInt(opts["hsk-floor"] || "1", 10);

if (!section || !titleEn) {
  console.error("Missing --section or --title-en");
  process.exit(2);
}

const videosList = existsSync(VIDEOS_JSON)
  ? JSON.parse(readFileSync(VIDEOS_JSON, "utf8"))
  : [];

// Peek the ID early so we can bail before downloading if duplicate.
const idMatch = url.match(/(?:v=|\/shorts\/|youtu\.be\/)([A-Za-z0-9_-]{11})/);
if (!idMatch) {
  console.error("Could not parse YouTube ID from URL");
  process.exit(2);
}
const earlyVideoId = `yt-${idMatch[1]}`;
if (videosList.find((v) => v.id === earlyVideoId) && !force) {
  console.error(
    `videos.json already has ${earlyVideoId}. Re-run with --force to overwrite.`,
  );
  process.exit(1);
}

const result = await transcribeAndTokenize(url, {
  log: (m) => console.log(m),
});

const { totalTokens, resolvedVocab, resolvedCedict, unresolved } =
  result.coverage;
console.log(
  `[coverage] ${result.captions.cues.length} cues, ${totalTokens} tokens — HSK ${resolvedVocab} (${Math.round((100 * resolvedVocab) / Math.max(1, totalTokens))}%), CEDICT ${resolvedCedict} (${Math.round((100 * resolvedCedict) / Math.max(1, totalTokens))}%), unresolved ${unresolved}`,
);

if (dryRun) {
  console.log("--- DRY RUN ---");
  console.log("First 2 cues:");
  console.log(JSON.stringify(result.captions.cues.slice(0, 2), null, 2));
  process.exit(0);
}

console.log(`[write] data/captions/${result.videoId}.json`);
writeCaptions(result.videoId, result.captions);

const entry = {
  id: result.videoId,
  youtube_id: result.youtubeId,
  title_zh: result.titleZh,
  title_en: titleEn,
  section,
  hsk_floor: hskFloor,
  duration_s: result.durationS,
};
const existingIdx = videosList.findIndex((v) => v.id === result.videoId);
if (existingIdx >= 0) videosList[existingIdx] = entry;
else videosList.push(entry);
writeFileSync(VIDEOS_JSON, JSON.stringify(videosList, null, 2) + "\n");

console.log(`✓ Imported ${result.videoId}`);

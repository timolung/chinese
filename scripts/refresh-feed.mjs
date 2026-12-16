#!/usr/bin/env node
// Autonomous feed refresher. Runs daily via GH Action (and locally on demand).
//
// Discovery:    YouTube RSS per channel (no key, no cookie) — latest ~15.
// Candidates:   shuffled within channel, round-robin across channels, with
//               channel order shuffled per run for day-to-day diversity.
// Transport:    audio download + whisper.cpp (primary).
//               VTT grab + jieba (fallback when audio is blocked and zh CC
//               is published, manual or auto).
// Budget:       stop at 15 imports, 100 attempts, or 35 wall-clock minutes.
// Memory:       data/feed-blocklist.json records failures; after 3 attempts
//               a video is permanently skipped.
//
// Usage:
//   node scripts/refresh-feed.mjs [--dry-run] [--channel=@handle]
//   --dry-run  = list would-process URLs without downloading/transcribing
//   --channel  = restrict to a single handle (debug)

import {
  existsSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  fetchMetadata,
  pickZhSubtitle,
  tokenizeSegments,
  summarizeCoverage,
  writeCaptions,
  deleteCaptions,
  YT_DLP_EXTRACTOR_ARGS,
} from "./lib/transcribe-and-tokenize.mjs";
import {
  ensureChannelIds,
  discoverChannel,
} from "./lib/rss-discover.mjs";
import { fetchVttSegments } from "./lib/vtt-to-segments.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CHANNELS_JSON = join(REPO_ROOT, "data", "feed-channels.json");
const FEED_JSON = join(REPO_ROOT, "data", "feed.json");
const VIDEOS_JSON = join(REPO_ROOT, "data", "videos.json");
const SECTIONS_JSON = join(REPO_ROOT, "data", "sections.json");
const BLOCKLIST_JSON = join(REPO_ROOT, "data", "feed-blocklist.json");
const CAPTIONS_DIR = join(REPO_ROOT, "data", "captions");
const WHISPER_MODEL = join(
  process.env.HOME || "",
  ".cache/whisper/ggml-medium.bin",
);

const FEED_CAP = 50;
const TARGET_IMPORTS = 15;
const MAX_ATTEMPTS = 100;
const MAX_WALL_MS = 35 * 60 * 1000;
const MAX_DURATION_S = 300;
const BLOCKLIST_RETRY_LIMIT = 3;

function parseArgs(argv) {
  const opts = {};
  for (const a of argv) {
    if (a.startsWith("--")) {
      const [k, ...v] = a.slice(2).split("=");
      opts[k] = v.length ? v.join("=") : true;
    }
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const DRY_RUN = !!opts["dry-run"];
const ONLY_CHANNEL = opts.channel ?? null;

function readJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

function writeJson(path, value) {
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Zip channels[].candidates[] round-robin into one flat list.
function roundRobin(channelBuckets) {
  const out = [];
  let i = 0;
  while (true) {
    let drained = true;
    for (const bucket of channelBuckets) {
      if (i < bucket.length) {
        out.push(bucket[i]);
        drained = false;
      }
    }
    if (drained) break;
    i++;
  }
  return out;
}

function inferSection(title, sections) {
  const t = title.toLowerCase();
  for (const s of sections) {
    const slug = s.toLowerCase();
    if (t.includes(slug)) return s;
    const tail = slug.split("-").pop();
    if (tail && tail.length >= 4 && t.includes(tail)) return s;
  }
  return "feed";
}

function recordFailure(blocklist, youtubeId, reason) {
  const now = new Date().toISOString();
  const prior = blocklist[youtubeId] ?? {
    attempts: 0,
    first_seen: now,
    reason,
  };
  prior.attempts += 1;
  prior.last_attempt = now;
  prior.reason = reason;
  blocklist[youtubeId] = prior;
  writeJson(BLOCKLIST_JSON, blocklist);
}

// --- audio + whisper path (same shape as before, inlined so we can keep
// VTT fallback in the same try/catch and clean up on partial failure) ---

function downloadAudio(url, youtubeId) {
  const audioBase = join(tmpdir(), youtubeId);
  const audioPath = `${audioBase}.wav`;
  execFileSync(
    "yt-dlp",
    [
      "-x",
      "--audio-format",
      "wav",
      "--postprocessor-args",
      "-ar 16000 -ac 1",
      "-o",
      `${audioBase}.%(ext)s`,
      "--quiet",
      "--no-warnings",
      ...YT_DLP_EXTRACTOR_ARGS,
      url,
    ],
    { stdio: ["ignore", "inherit", "inherit"] },
  );
  if (!existsSync(audioPath)) {
    throw new Error(`yt-dlp did not produce ${audioPath}`);
  }
  return audioPath;
}

function runWhisper(audioPath, youtubeId) {
  if (!existsSync(WHISPER_MODEL)) {
    throw new Error(`Whisper model not found at ${WHISPER_MODEL}`);
  }
  const whisperBase = join(tmpdir(), `${youtubeId}-whisper`);
  execFileSync(
    "whisper-cli",
    ["-m", WHISPER_MODEL, "-l", "zh", "-ojf", "-of", whisperBase, audioPath],
    { stdio: ["ignore", "inherit", "inherit"] },
  );
  const whisperJsonPath = `${whisperBase}.json`;
  const data = JSON.parse(readFileSync(whisperJsonPath, "utf8"));
  try {
    unlinkSync(whisperJsonPath);
  } catch {
    // tolerated
  }
  return data;
}

function safeUnlink(p) {
  try {
    if (p && existsSync(p)) unlinkSync(p);
  } catch {
    // tolerated
  }
}

// --- main ---

const started = Date.now();
const deadline = started + MAX_WALL_MS;

let channels = readJson(CHANNELS_JSON, []);
const feed = readJson(FEED_JSON, []);
const videos = readJson(VIDEOS_JSON, []);
const sectionsMeta = readJson(SECTIONS_JSON, { sections: [] });
const sections = sectionsMeta.sections ?? [];
const blocklist = readJson(BLOCKLIST_JSON, {});

console.log("[refresh-feed] bootstrapping channel ids (if needed)");
channels = await ensureChannelIds(channels, CHANNELS_JSON);

const targetChannels = (
  ONLY_CHANNEL
    ? channels.filter((c) => c.handle === ONLY_CHANNEL)
    : channels.filter((c) => c.enabled !== false)
).filter((c) => c.channel_id);

const knownIds = new Set([
  ...feed.map((f) => f.youtube_id),
  ...videos.map((v) => v.youtube_id),
]);

console.log(
  `[refresh-feed] ${targetChannels.length} channel(s); feed=${feed.length}, known=${knownIds.size}, blocklist=${Object.keys(blocklist).length}`,
);

// Discover + shuffle within each channel
const buckets = [];
for (const ch of targetChannels) {
  let entries;
  try {
    entries = await discoverChannel(ch);
  } catch (e) {
    console.log(`  [${ch.handle}] RSS failed: ${e.message}`);
    continue;
  }
  const eligible = entries.filter((e) => {
    if (knownIds.has(e.youtubeId)) return false;
    const b = blocklist[e.youtubeId];
    if (b && b.attempts >= BLOCKLIST_RETRY_LIMIT) return false;
    return true;
  });
  const shuffled = shuffle(eligible).map((e) => ({ ...e, channel: ch }));
  console.log(
    `  [${ch.handle}] ${entries.length} in RSS, ${eligible.length} eligible → ${shuffled.length} candidates`,
  );
  if (shuffled.length > 0) buckets.push(shuffled);
}

// Round-robin across channels (channel order shuffled per run)
const candidates = roundRobin(shuffle(buckets));
console.log(`[refresh-feed] ${candidates.length} candidates in pool`);

if (DRY_RUN) {
  for (const c of candidates.slice(0, 30)) {
    console.log(
      `  [dry-run] ${c.channel.handle} ${c.youtubeId} ${c.title.slice(0, 60)}`,
    );
  }
  console.log(
    `[dry-run] (showed first ${Math.min(30, candidates.length)} of ${candidates.length})`,
  );
  process.exit(0);
}

const newEntries = [];
let attempts = 0;

for (const cand of candidates) {
  if (newEntries.length >= TARGET_IMPORTS) {
    console.log(`[budget] reached ${TARGET_IMPORTS} imports — stopping`);
    break;
  }
  if (attempts >= MAX_ATTEMPTS) {
    console.log(`[budget] reached ${MAX_ATTEMPTS} attempts — stopping`);
    break;
  }
  if (Date.now() >= deadline) {
    console.log(`[budget] ${MAX_WALL_MS / 60000}min wall-clock — stopping`);
    break;
  }
  attempts += 1;

  const url = `https://www.youtube.com/watch?v=${cand.youtubeId}`;
  const log = (m) => console.log(`  ${m}`);
  console.log(
    `[${attempts}/${MAX_ATTEMPTS}] ${cand.channel.handle} ${cand.youtubeId} ${cand.title.slice(0, 50)}`,
  );

  // 1. metadata (duration + subtitles dict in one yt-dlp call)
  let meta;
  try {
    meta = fetchMetadata(url);
  } catch (e) {
    log(`✗ metadata failed: ${e.message.split("\n")[0]}`);
    recordFailure(blocklist, cand.youtubeId, "metadata-failed");
    continue;
  }
  if (meta.durationS > MAX_DURATION_S) {
    log(`skip: duration ${meta.durationS}s > ${MAX_DURATION_S}`);
    recordFailure(blocklist, cand.youtubeId, "too-long");
    // bump attempts to MAX so we don't keep refetching this each day
    blocklist[cand.youtubeId].attempts = BLOCKLIST_RETRY_LIMIT;
    writeJson(BLOCKLIST_JSON, blocklist);
    continue;
  }

  // 2. try whisper (primary); on audio-download failure, try VTT (fallback)
  let whisperData = null;
  let source = "whisper-local";
  let audioPath = null;

  try {
    log(`[audio] downloading`);
    audioPath = downloadAudio(url, cand.youtubeId);
  } catch (e) {
    log(`audio blocked: ${e.message.split("\n")[0]}`);
    const pick = pickZhSubtitle(meta);
    if (!pick) {
      log(`✗ no zh CC available — permafail`);
      recordFailure(blocklist, cand.youtubeId, "audio-blocked-no-cc");
      continue;
    }
    try {
      log(`[vtt] fallback → ${pick.lang} (${pick.auto ? "auto" : "manual"})`);
      whisperData = fetchVttSegments(url, cand.youtubeId, pick);
      source = `youtube-cc-${pick.auto ? "auto" : "manual"}-${pick.lang}`;
    } catch (ve) {
      log(`✗ VTT fallback failed: ${ve.message.split("\n")[0]}`);
      recordFailure(blocklist, cand.youtubeId, "audio-blocked-vtt-failed");
      continue;
    }
  }

  if (!whisperData && audioPath) {
    try {
      log(`[whisper] ${meta.durationS}s`);
      whisperData = runWhisper(audioPath, cand.youtubeId);
    } catch (e) {
      log(`✗ whisper failed: ${e.message.split("\n")[0]}`);
      recordFailure(blocklist, cand.youtubeId, "whisper-failed");
      safeUnlink(audioPath);
      continue;
    }
    safeUnlink(audioPath);
  }

  // 3. tokenize
  let cues;
  try {
    cues = tokenizeSegments(whisperData);
  } catch (e) {
    log(`✗ tokenize failed: ${e.message.split("\n")[0]}`);
    recordFailure(blocklist, cand.youtubeId, "tokenize-failed");
    continue;
  }
  if (cues.length === 0) {
    log(`✗ empty cues`);
    recordFailure(blocklist, cand.youtubeId, "empty-cues");
    continue;
  }

  const videoId = `yt-${cand.youtubeId}`;
  const captions = { video_id: videoId, source, cues };
  writeCaptions(videoId, captions);

  const section = inferSection(cand.title, sections);
  const cov = summarizeCoverage(cues);
  newEntries.push({
    id: videoId,
    youtube_id: cand.youtubeId,
    title_zh: cand.title,
    title_en: cand.title,
    section,
    hsk_floor: 1,
    duration_s: meta.durationS,
    channel_handle: cand.channel.handle,
    imported_at: new Date().toISOString(),
  });
  log(
    `✓ via ${source} HSK ${cov.resolvedVocab}/${cov.totalTokens} → section=${section}`,
  );
}

if (newEntries.length === 0) {
  console.log("[done] no imports");
  process.exit(0);
}

const combined = [...newEntries, ...feed];
const kept = combined.slice(0, FEED_CAP);
const pruned = combined.slice(FEED_CAP);

const libraryIds = new Set(videos.map((v) => v.id));
for (const p of pruned) {
  if (libraryIds.has(p.id)) continue;
  deleteCaptions(p.id);
}

writeJson(FEED_JSON, kept);

console.log(
  `[done] ${newEntries.length} imported, ${attempts} attempts, feed=${kept.length}, pruned=${pruned.length}, elapsed=${Math.round((Date.now() - started) / 1000)}s`,
);

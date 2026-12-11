#!/usr/bin/env node
// Autonomous feed refresher. Runs daily via GH Action (and locally on
// demand). For each enabled channel in data/feed-channels.json:
//   - list recent videos from /shorts and /videos tabs via yt-dlp
//   - keep only duration <= 300s
//   - skip anything already in feed.json or videos.json
//   - take up to max_per_refresh newest NEW videos
//   - run shared transcribe+tokenize pipeline
//   - append to feed.json with section inferred from title
// Then prune feed.json to 50 entries; delete pruned captions unless
// also in videos.json.
//
// Usage:
//   node scripts/refresh-feed.mjs [--dry-run] [--channel=@handle]
//   --dry-run  = list would-import URLs without running whisper
//   --channel  = restrict to a single handle (debug)

import { execFileSync } from "node:child_process";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  transcribeAndTokenize,
  writeCaptions,
  deleteCaptions,
} from "./lib/transcribe-and-tokenize.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CHANNELS_JSON = join(REPO_ROOT, "data", "feed-channels.json");
const FEED_JSON = join(REPO_ROOT, "data", "feed.json");
const VIDEOS_JSON = join(REPO_ROOT, "data", "videos.json");
const SECTIONS_JSON = join(REPO_ROOT, "data", "sections.json");
const CAPTIONS_DIR = join(REPO_ROOT, "data", "captions");

const FEED_CAP = 50;
const MAX_DURATION_S = 300;
const LIST_DEPTH = 10; // peek this many latest per tab before filtering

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

function listChannelTab(handle, tab) {
  // yt-dlp --flat-playlist emits NDJSON entries with id, title, duration.
  // Shorts tab sometimes returns durations; videos tab reliably does.
  const url = `https://www.youtube.com/${handle}/${tab}`;
  let out;
  try {
    out = execFileSync(
      "yt-dlp",
      [
        "--flat-playlist",
        "--no-warnings",
        "--playlist-end",
        String(LIST_DEPTH),
        "--print",
        "%(id)s\t%(duration)s\t%(title).200s",
        url,
      ],
      { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 },
    );
  } catch (e) {
    console.log(`  [${handle}/${tab}] skipped: ${e.message.split("\n")[0]}`);
    return [];
  }
  const lines = out.split("\n").filter(Boolean);
  const entries = [];
  for (const line of lines) {
    const [id, durRaw, ...titleParts] = line.split("\t");
    const title = titleParts.join("\t");
    const duration = durRaw && durRaw !== "NA" ? Number(durRaw) : null;
    entries.push({ youtubeId: id, duration, title });
  }
  return entries;
}

function inferSection(title, sections) {
  const t = title.toLowerCase();
  for (const s of sections) {
    const slug = s.toLowerCase();
    if (t.includes(slug)) return s;
    // Dash-free variant (e.g. "actions-motion" → "motion")
    const bareTail = slug.split("-").pop();
    if (bareTail && bareTail.length >= 4 && t.includes(bareTail)) return s;
  }
  return "feed";
}

// --- MAIN ---

const channels = readJson(CHANNELS_JSON, []);
const feed = readJson(FEED_JSON, []);
const videos = readJson(VIDEOS_JSON, []);
const sectionsMeta = readJson(SECTIONS_JSON, { sections: [] });
const sections = sectionsMeta.sections ?? [];

const knownIds = new Set([
  ...feed.map((f) => f.youtube_id),
  ...videos.map((v) => v.youtube_id),
]);

const targetChannels = ONLY_CHANNEL
  ? channels.filter((c) => c.handle === ONLY_CHANNEL)
  : channels.filter((c) => c.enabled !== false);

console.log(
  `[refresh-feed] ${targetChannels.length} channel(s); feed has ${feed.length}, known ids: ${knownIds.size}`,
);

const candidates = [];

for (const ch of targetChannels) {
  console.log(`[channel] ${ch.handle} (${ch.name}) max=${ch.max_per_refresh}`);
  // Walk /shorts first (short-form), then /videos as backup
  const seen = new Set();
  const perChannel = [];
  for (const tab of ["shorts", "videos"]) {
    for (const ent of listChannelTab(ch.handle, tab)) {
      if (seen.has(ent.youtubeId)) continue;
      seen.add(ent.youtubeId);
      if (knownIds.has(ent.youtubeId)) continue;
      if (ent.duration != null && ent.duration > MAX_DURATION_S) continue;
      perChannel.push({ ...ent, channel: ch });
      if (perChannel.length >= ch.max_per_refresh) break;
    }
    if (perChannel.length >= ch.max_per_refresh) break;
  }
  if (perChannel.length === 0) {
    console.log(`  (no new eligible videos)`);
    continue;
  }
  for (const c of perChannel) {
    console.log(
      `  → ${c.youtubeId} (${c.duration ?? "?"}s) ${c.title.slice(0, 60)}`,
    );
    candidates.push(c);
  }
}

if (DRY_RUN) {
  console.log(`[dry-run] would import ${candidates.length}, exiting`);
  process.exit(0);
}

if (candidates.length === 0) {
  console.log("[done] no new videos");
  process.exit(0);
}

const newEntries = [];
for (const c of candidates) {
  const url = `https://www.youtube.com/watch?v=${c.youtubeId}`;
  try {
    console.log(`[import] ${c.youtubeId}`);
    const result = await transcribeAndTokenize(url, {
      log: (m) => console.log(`  ${m}`),
    });
    // Gate again on duration from yt-dlp metadata (sometimes
    // --flat-playlist reports NA)
    if (result.durationS > MAX_DURATION_S) {
      console.log(
        `  skipped: real duration ${result.durationS}s > ${MAX_DURATION_S}`,
      );
      continue;
    }
    writeCaptions(result.videoId, result.captions);
    const section = inferSection(result.titleZh, sections);
    const entry = {
      id: result.videoId,
      youtube_id: result.youtubeId,
      title_zh: result.titleZh,
      title_en: result.titleZh, // placeholder; owner can hand-edit
      section,
      hsk_floor: 1,
      duration_s: result.durationS,
      channel_handle: c.channel.handle,
      imported_at: new Date().toISOString(),
    };
    newEntries.push(entry);
    console.log(
      `  ✓ ${result.videoId} section=${section} HSK ${result.coverage.resolvedVocab}/${result.coverage.totalTokens}`,
    );
  } catch (e) {
    console.log(`  ✗ ${c.youtubeId} failed: ${e.message.split("\n")[0]}`);
  }
}

if (newEntries.length === 0) {
  console.log("[done] nothing imported (all candidates failed)");
  process.exit(0);
}

// Prepend new entries (newest-first) and cap
const combined = [...newEntries, ...feed];
const kept = combined.slice(0, FEED_CAP);
const pruned = combined.slice(FEED_CAP);

// Delete captions for pruned entries not referenced by library
const libraryIds = new Set(videos.map((v) => v.id));
for (const p of pruned) {
  if (libraryIds.has(p.id)) continue;
  deleteCaptions(p.id);
}

writeJson(FEED_JSON, kept);

console.log(
  `[done] imported ${newEntries.length}, feed=${kept.length}, pruned ${pruned.length}`,
);

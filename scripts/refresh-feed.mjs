#!/usr/bin/env node
// Feed refresher. Captions-only — no audio download, no whisper.
//
// Discovery:   YouTube RSS per channel (no key, no cookie).
// Candidates:  shuffled within channel, round-robin across channels,
//              with channel order shuffled per run for diversity.
// Transcripts: lib/transcript-providers/index.mjs walks a static chain —
//              free python (youtube-transcript-api) first, then paid
//              free-tier providers (ScrapeCreators → Supadata → SocialKit)
//              with per-provider monthly quota tracked in
//              data/feed-provider-usage.json.
// Budget:      stop at 15 imports, 100 attempts, or 35 min wall-clock.
//              MAX_DURATION_S is a pre-pay gate only: when the watch-
//              page scrape gives us duration up front we skip over-long
//              videos for free. If the scrape fails and we fall through
//              to a paid transcript, we keep whatever comes back — no
//              point throwing away a credit we've already spent.
// Memory:      data/feed-blocklist.json records failures; permanent
//              skip after 3 attempts.
//
// Limitations: only works for videos some provider can return Chinese
// captions for. In practice that's channels publishing manual zh captions
// (DadaMandarin, Jiayou, MandarinClick, etc.). English-only and
// no-captions uploads silently drop out of the feed.
//
// Usage:
//   node scripts/refresh-feed.mjs [--dry-run] [--channel=@handle]

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  tokenizeSegments,
  summarizeCoverage,
  writeCaptions,
  deleteCaptions,
} from "./lib/transcribe-and-tokenize.mjs";
import { ensureChannelIds, discoverChannel } from "./lib/rss-discover.mjs";
import { fetchWatchMetadata } from "./lib/youtube-watch-scrape.mjs";
import { fetchDurations } from "./lib/youtube-duration.mjs";
import { fetchSavedVideoIds, sheetsUrl } from "./lib/saved-videos.mjs";
import {
  fetchTranscript,
  toWhisperShape,
} from "./lib/transcript-providers/index.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CHANNELS_JSON = join(REPO_ROOT, "data", "feed-channels.json");
const FEED_JSON = join(REPO_ROOT, "data", "feed.json");
const VIDEOS_JSON = join(REPO_ROOT, "data", "videos.json");
const SECTIONS_JSON = join(REPO_ROOT, "data", "sections.json");
const BLOCKLIST_JSON = join(REPO_ROOT, "data", "feed-blocklist.json");

const FEED_CAP = 50;
// Belt-and-suspenders safety floor — pruning will never drop the feed
// below this many entries, even if the FEED_CAP is lowered later or
// the sliding-window logic changes.
const MIN_FEED_SIZE = 15;
const TARGET_IMPORTS = 15;
const MAX_ATTEMPTS = 100;
const MAX_WALL_MS = 35 * 60 * 1000;
const MAX_DURATION_S = 900;
const BLOCKLIST_RETRY_LIMIT = 3;
// Blocklist entries older than this get dropped at the start of each run.
// Lets videos re-enter the candidate pool when YouTube later adds captions
// or our adapter improves. 100d ≈ 20 refresh cycles at the 5d cadence.
const BLOCKLIST_TTL_DAYS = 100;
// Sliding window: any entry imported less than this many days ago is
// protected from eviction even if the feed goes over FEED_CAP. At the
// every-5-day cron cadence this guarantees ≥2 refresh cycles of visibility.
const MIN_RETENTION_DAYS = 14;
const MIN_RETENTION_MS = MIN_RETENTION_DAYS * 24 * 60 * 60 * 1000;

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

// --- main ---

const started = Date.now();
const deadline = started + MAX_WALL_MS;

let channels = readJson(CHANNELS_JSON, []);
const feed = readJson(FEED_JSON, []);
const videos = readJson(VIDEOS_JSON, []);
const sectionsMeta = readJson(SECTIONS_JSON, { sections: [] });
const sections = sectionsMeta.sections ?? [];
const blocklist = readJson(BLOCKLIST_JSON, {});

{
  const cutoff = Date.now() - BLOCKLIST_TTL_DAYS * 24 * 60 * 60 * 1000;
  let expired = 0;
  for (const [id, entry] of Object.entries(blocklist)) {
    const ts = new Date(entry.last_attempt ?? entry.first_seen ?? 0).getTime();
    if (ts && ts < cutoff) {
      delete blocklist[id];
      expired++;
    }
  }
  if (expired > 0) {
    console.log(`[refresh-feed] expired ${expired} blocklist entry/entries older than ${BLOCKLIST_TTL_DAYS}d`);
    writeJson(BLOCKLIST_JSON, blocklist);
  }
}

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
    `  [${ch.handle}] ${entries.length} in RSS, ${eligible.length} eligible`,
  );
  if (shuffled.length > 0) buckets.push(shuffled);
}

let candidates = roundRobin(shuffle(buckets));
console.log(`[refresh-feed] ${candidates.length} candidates in pool`);

// Pre-filter by duration using the YouTube Data API v3 when a key is
// present. One batched call per ≤50 IDs, 1 quota unit each (10k/day
// free). Cheaper and bot-wall-proof compared to scraping the watch
// page per candidate. Over-long videos get blocklisted here so they
// never cost a transcript credit. When the key is missing or the API
// errors, we fall through to the per-candidate watch-page scrape
// below — existing behavior.
if (process.env.YOUTUBE_API_KEY && candidates.length > 0) {
  const durationsByVideoId = new Map();
  try {
    const got = await fetchDurations(candidates.map((c) => c.youtubeId));
    for (const [id, s] of got) durationsByVideoId.set(id, s);
    console.log(
      `[duration-prefilter] resolved ${got.size}/${candidates.length} via YouTube API`,
    );
  } catch (e) {
    console.log(
      `[duration-prefilter] API call failed (${e.message.split("\n")[0]}) — falling back to per-candidate watch-page scrape`,
    );
  }
  if (durationsByVideoId.size > 0) {
    const before = candidates.length;
    const kept = [];
    let tooLong = 0;
    for (const cand of candidates) {
      const s = durationsByVideoId.get(cand.youtubeId);
      if (s != null && s > MAX_DURATION_S) {
        tooLong += 1;
        recordFailure(blocklist, cand.youtubeId, "too-long");
        blocklist[cand.youtubeId].attempts = BLOCKLIST_RETRY_LIMIT;
        continue;
      }
      cand.prefilteredDurationS = s ?? null;
      kept.push(cand);
    }
    if (tooLong > 0) writeJson(BLOCKLIST_JSON, blocklist);
    candidates = kept;
    console.log(
      `[duration-prefilter] dropped ${tooLong} over-${MAX_DURATION_S}s videos; ${candidates.length}/${before} candidates remain`,
    );
  }
}

if (DRY_RUN) {
  for (const c of candidates.slice(0, 30)) {
    console.log(
      `  [dry-run] ${c.channel.handle} ${c.youtubeId} ${c.title.slice(0, 60)}`,
    );
  }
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
    console.log(`[budget] wall-clock deadline — stopping`);
    break;
  }
  attempts += 1;

  console.log(
    `[${attempts}/${MAX_ATTEMPTS}] ${cand.channel.handle} ${cand.youtubeId} ${cand.title.slice(0, 50)}`,
  );

  // Watch-page scrape gives us duration + title up front, which lets us
  // skip over-long videos without paying a transcript credit. When
  // YouTube rate-limits the GHA runner (429), we fall through without
  // that info and do a post-transcript duration check instead. That
  // costs 1 credit per too-long video (small penalty) but unblocks the
  // whole pipeline when YouTube's bot wall goes up.
  let meta = null;
  try {
    meta = await fetchWatchMetadata(cand.youtubeId);
  } catch (e) {
    console.log(`  ⚠ watch-page fetch failed (${e.message.split("\n")[0]}) — continuing without duration check`);
  }

  if (meta?.durationS != null && meta.durationS > MAX_DURATION_S) {
    console.log(`  skip: duration ${meta.durationS}s > ${MAX_DURATION_S}`);
    recordFailure(blocklist, cand.youtubeId, "too-long");
    blocklist[cand.youtubeId].attempts = BLOCKLIST_RETRY_LIMIT;
    writeJson(BLOCKLIST_JSON, blocklist);
    continue;
  }

  let transcript;
  try {
    transcript = await fetchTranscript(cand.youtubeId);
  } catch (e) {
    console.log(`  ✗ transcript fetch failed: ${e.message.split("\n")[0]}`);
    recordFailure(blocklist, cand.youtubeId, "transcript-fetch-failed");
    continue;
  }

  if (!transcript.ok) {
    // run-exhausted = every provider unavailable (no keys, quotas spent,
    // python ip-blocked). Abort the run; next cron tick may have quota.
    if (transcript.reason === "run-exhausted") {
      const summary = (transcript.attempts ?? [])
        .map((a) => `${a.name}:${a.reason}`)
        .join(", ");
      console.log(`  ✗ all providers unavailable (${summary}) — aborting run`);
      break;
    }
    // no-zh-transcript = at least one provider reached YouTube and
    // confirmed captions missing. Permanent skip for this video.
    const summary = (transcript.attempts ?? [])
      .map((a) => `${a.name}:${a.reason}`)
      .join(", ");
    console.log(`  ✗ no transcript (${summary})`);
    recordFailure(blocklist, cand.youtubeId, transcript.reason);
    blocklist[cand.youtubeId].attempts = BLOCKLIST_RETRY_LIMIT;
    writeJson(BLOCKLIST_JSON, blocklist);
    continue;
  }

  // No post-transcript duration gate: MAX_DURATION_S is a pre-pay
  // filter. Once we've spent a credit, keep whatever came back —
  // throwing it away would double-charge us on the next run.
  const lastCueEnd = transcript.cues.at(-1)?.to_ms ?? 0;
  const inferredDurationS = Math.round(lastCueEnd / 1000);

  let cues;
  try {
    cues = tokenizeSegments(toWhisperShape(transcript.cues));
  } catch (e) {
    console.log(`  ✗ tokenize failed: ${e.message.split("\n")[0]}`);
    recordFailure(blocklist, cand.youtubeId, "tokenize-failed");
    continue;
  }
  if (cues.length === 0) {
    console.log(`  ✗ empty cues`);
    recordFailure(blocklist, cand.youtubeId, "empty-cues");
    continue;
  }

  const videoId = `yt-${cand.youtubeId}`;
  const source = `${transcript.provider}-${transcript.auto ? "auto" : "manual"}-${transcript.lang}`;
  writeCaptions(videoId, { video_id: videoId, source, cues });

  const titleZh = meta?.title ?? cand.title;
  const section = inferSection(titleZh, sections);
  const cov = summarizeCoverage(cues);

  newEntries.push({
    id: videoId,
    youtube_id: cand.youtubeId,
    title_zh: titleZh,
    title_en: titleZh,
    section,
    hsk_floor: 1,
    duration_s:
      meta?.durationS ?? cand.prefilteredDurationS ?? inferredDurationS,
    channel_handle: cand.channel.handle,
    imported_at: new Date().toISOString(),
  });
  console.log(
    `  ✓ ${source} HSK ${cov.resolvedVocab}/${cov.totalTokens} → section=${section}`,
  );
}

if (newEntries.length === 0) {
  console.log("[done] no imports");
  process.exit(0);
}

const combined = [...newEntries, ...feed];
// Sliding-window eviction: entries younger than MIN_RETENTION_DAYS are
// always kept. Older entries fill the remaining slots up to FEED_CAP,
// newest-first; anything past that is pruned. Captions for pruned items
// are deleted unless the owner has saved them to data/videos.json.
// Videos the owner starred (synced "video:<id>" rows) are never pruned
// and don't count toward the cap. If saved ids can't be read, skip
// pruning entirely this run rather than risk deleting a saved video.
const savedIds = await fetchSavedVideoIds(sheetsUrl(REPO_ROOT));
if (savedIds === null) {
  console.log("[prune] could not read saved videos from backend (is SHEETS_PASSWORD set?) — skipping prune this run");
} else {
  console.log(`[prune] ${savedIds.size} saved video(s) exempt`);
}
const now = Date.now();
const isSaved = (e) => savedIds === null || savedIds.has(e.id);
const isProtected = (e) => {
  const ts = e.imported_at ? new Date(e.imported_at).getTime() : 0;
  return now - ts < MIN_RETENTION_MS;
};
const savedEntries = combined.filter((e) => !isProtected(e) && isSaved(e));
const protectedEntries = combined.filter(isProtected);
const olderEntries = combined.filter((e) => !isProtected(e) && !isSaved(e));
const effectiveCap = Math.max(FEED_CAP, MIN_FEED_SIZE);
const slotsLeft = Math.max(0, effectiveCap - protectedEntries.length);
const kept = [
  ...protectedEntries,
  ...olderEntries.slice(0, slotsLeft),
  ...savedEntries,
];
const pruned = olderEntries.slice(slotsLeft);

const libraryIds = new Set(videos.map((v) => v.id));
for (const p of pruned) {
  if (libraryIds.has(p.id)) continue;
  deleteCaptions(p.id);
}

writeJson(FEED_JSON, kept);

console.log(
  `[done] ${newEntries.length} imported, ${attempts} attempts, feed=${kept.length} (${protectedEntries.length} protected), pruned=${pruned.length}, elapsed=${Math.round((Date.now() - started) / 1000)}s`,
);

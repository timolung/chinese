// Transcript provider orchestrator.
//
// Walks a static provider chain, asking each in turn for the Chinese
// transcript of a given video id. First ok result wins. Tracks paid-tier
// usage through usage.mjs so we don't blow through free-tier credits
// mid-month.
//
// Chain (free-first, smallest-cap-last):
//   1. youtube-api     — free (python youtube-transcript-api); worth a
//                        shot per video since the GHA datacenter ban
//                        isn't total, and a hit costs no quota.
//   2. scrapecreators  — 100 credits/mo; 0 credits on miss or cache hit,
//                        so cheapest to try after the free fallback.
//   3. supadata        — 100 credits/mo; 1 credit per request.
//   4. socialkit       — 20 credits/mo; last resort.
//
// Returned shape, matching the single-provider API that refresh-feed used:
//   { ok: true, lang, auto, cues: [{from_ms,to_ms,text}], provider }
//   { ok: false, reason: "no-zh-transcript" | "run-exhausted", attempts }
//
// - "no-zh-transcript" means at least one provider reached YouTube and
//   confirmed the video has no usable Chinese captions. Blocklist it.
// - "run-exhausted" means every provider was unavailable (no key, quota
//   out, python ip-blocked, network). Abort the run — the next cron tick
//   may have quota again.

import { tryYoutubeApi } from "./youtube-api.mjs";
import { tryScrapeCreators } from "./scrapecreators.mjs";
import { trySupadata } from "./supadata.mjs";
import { trySocialKit } from "./socialkit.mjs";
import {
  loadUsage,
  saveUsage,
  canCall,
  incrementCall,
  markExhausted,
} from "./usage.mjs";

const PROVIDERS = [
  { name: "youtube-api", fn: tryYoutubeApi, cap: Infinity, envVar: null },
  { name: "scrapecreators", fn: tryScrapeCreators, cap: 100, envVar: "SCRAPECREATORS_API_KEY" },
  { name: "supadata", fn: trySupadata, cap: 100, envVar: "SUPADATA_API_KEY" },
  { name: "socialkit", fn: trySocialKit, cap: 20, envVar: "SOCIALKIT_API_KEY" },
];

// Providers that returned a transient error (429, ip-block) within this
// process invocation. Skipped for the rest of the run, not persisted —
// the ledger tracks real quota consumption separately, via creditsUsed.
const runSkip = new Set();

// Reasons that mean "YouTube responded, this video genuinely has no
// zh captions" — i.e. per-video failures that should blocklist the video.
const LEGIT_MISS_REASONS = new Set([
  "no-zh-transcript",
  "video-unavailable",
  "transcripts-disabled",
]);

export async function fetchTranscript(youtubeId) {
  const usage = loadUsage();
  const attempts = [];

  for (const p of PROVIDERS) {
    if (p.envVar && !process.env[p.envVar]) {
      attempts.push({ name: p.name, reason: "no-key" });
      continue;
    }
    if (p.cap !== Infinity && !canCall(usage, p.name, p.cap)) {
      attempts.push({ name: p.name, reason: "quota-exhausted" });
      continue;
    }
    if (runSkip.has(p.name)) {
      attempts.push({ name: p.name, reason: "run-skip" });
      continue;
    }

    let result;
    try {
      result = await p.fn(youtubeId);
    } catch (e) {
      attempts.push({ name: p.name, reason: `exception: ${e.message?.split("\n")[0]}` });
      continue;
    }

    if (result.creditsUsed && Number.isFinite(result.creditsUsed) && result.creditsUsed > 0) {
      incrementCall(usage, p.name, result.creditsUsed);
      saveUsage(usage);
    }

    // bad-key is persistent — a bad key won't fix itself mid-month.
    // quota-exhausted (429) might be rate-limit or real exhaustion;
    // we can't tell, so only skip for the rest of this run. Real
    // monthly spend is tracked via creditsUsed, which will eventually
    // hit the cap and trigger canCall() to skip persistently.
    if (result.reason === "bad-key") {
      markExhausted(usage, p.name, p.cap);
      saveUsage(usage);
    } else if (result.reason === "quota-exhausted") {
      runSkip.add(p.name);
    }

    attempts.push({ name: p.name, ok: !!result.ok, reason: result.reason });

    if (result.ok) {
      return { ...result, provider: p.name, attempts };
    }
  }

  // Decide: is this a per-video miss, or a run-wide outage?
  const anyLegitMiss = attempts.some((a) => LEGIT_MISS_REASONS.has(a.reason));
  return {
    ok: false,
    reason: anyLegitMiss ? "no-zh-transcript" : "run-exhausted",
    attempts,
  };
}

// Reshape the provider cues into the whisper-style object that
// tokenizeSegments consumes. Preserved from the previous module so
// refresh-feed.mjs keeps its import surface stable.
export function toWhisperShape(cues) {
  return {
    transcription: cues.map((c) => ({
      offsets: { from: c.from_ms, to: c.to_ms },
      text: c.text,
    })),
  };
}

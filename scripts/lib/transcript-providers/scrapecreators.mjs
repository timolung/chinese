// ScrapeCreators adapter.
//   GET https://api.scrapecreators.com/v1/youtube/video/transcript
//   Headers: x-api-key
//   Params:  url (required), language, original_audio, cache_max_age
// Pricing:  1 credit per returned transcript, 0 credits on miss or cache hit.
//
// Strategy (all free when they miss, so cheap to cascade):
//   1. original_audio=true     — YouTube's "original spoken language" track
//      (covers channels where YouTube has reliably identified the audio as
//      Chinese, like DadaMandarin and Jiayou).
//   2. language=zh-Hans        — for channels where YouTube hasn't identified
//      the original audio (e.g. Peppa Pig Chinese dubs, DW Taiwan).
//   3. language=zh-Hant        — Taiwan / Hong Kong traditional-caption uploads
//      (jieba handles tw→cn via OpenCC downstream).
// At most one branch returns ok; any 1-credit charge lands on the one that
// actually produces cues. Misses are 0 credits per ScrapeCreators pricing.

const ENDPOINT = "https://api.scrapecreators.com/v1/youtube/video/transcript";
const BASE_PARAMS = { cache_max_age: "7d" };
const LANG_ATTEMPTS = [
  { original_audio: "true" },
  { language: "zh-Hans" },
  { language: "zh-Hant" },
];

function isZhLangName(name) {
  const c = String(name ?? "").toLowerCase();
  if (!c) return false;
  return c.includes("chinese") || c.includes("mandarin") || c.startsWith("zh");
}

async function callOnce(youtubeId, extra, key) {
  const params = new URLSearchParams({
    ...BASE_PARAMS,
    url: `https://www.youtube.com/watch?v=${youtubeId}`,
    ...extra,
  });

  let res;
  try {
    res = await fetch(`${ENDPOINT}?${params}`, {
      headers: { "x-api-key": key },
    });
  } catch {
    return { ok: false, reason: "network-error" };
  }

  if (res.status === 401 || res.status === 403) return { ok: false, reason: "bad-key" };
  if (res.status === 429) return { ok: false, reason: "quota-exhausted" };
  if (!res.ok) return { ok: false, reason: `http-${res.status}` };

  let body;
  try {
    body = await res.json();
  } catch {
    return { ok: false, reason: "bad-response" };
  }

  // SC charges 1 credit whenever it actually returns a transcript, 0
  // when captions are missing or the response is a cache hit. Capture
  // the real charge so a non-Chinese miss still debits the ledger.
  const creditsUsed = body.cached ? 0 : Number(body.credits_charged) || 0;

  if (!Array.isArray(body.transcript) || body.transcript.length === 0) {
    return { ok: false, reason: "no-zh-transcript", creditsUsed };
  }

  // Guard: SC's language field is a human-readable name ("Chinese",
  // "Chinese (Simplified)", "English", ...). Reject non-Chinese so we
  // don't ship English captions as Chinese on mislabeled uploads.
  if (!isZhLangName(body.language)) {
    return { ok: false, reason: "no-zh-transcript", creditsUsed };
  }

  const cues = body.transcript
    .filter((s) => s.text && String(s.text).trim())
    .map((s) => ({
      from_ms: Number(s.startMs),
      to_ms: Number(s.endMs),
      text: s.text,
    }));

  return {
    ok: true,
    lang: body.language || "zh",
    auto: false,
    cues,
    creditsUsed,
  };
}

export async function tryScrapeCreators(youtubeId) {
  const key = process.env.SCRAPECREATORS_API_KEY;
  if (!key) return { ok: false, reason: "no-key" };

  let totalCredits = 0;
  let lastMissReason = "no-zh-transcript";

  for (const extra of LANG_ATTEMPTS) {
    const r = await callOnce(youtubeId, extra, key);

    if (r.creditsUsed) totalCredits += r.creditsUsed;

    // Terminal errors — bail out of the cascade rather than burning more
    // calls when the provider is unreachable or the key is bad.
    if (r.reason === "bad-key" || r.reason === "quota-exhausted" || r.reason === "network-error") {
      return { ...r, creditsUsed: totalCredits };
    }

    if (r.ok) return { ...r, creditsUsed: totalCredits };

    lastMissReason = r.reason;
  }

  return { ok: false, reason: lastMissReason, creditsUsed: totalCredits };
}

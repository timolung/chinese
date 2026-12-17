// ScrapeCreators adapter.
//   GET https://api.scrapecreators.com/v1/youtube/video/transcript
//   Headers: x-api-key
//   Params:  url (required), language, cache_max_age
// Pricing:  1 credit per returned transcript, 0 credits on miss or cache hit.
//
// Strategy — a single `language=zh-Hans` call. Empirically SC's language
// code is a soft filter: asking for zh-Hans returns whatever Chinese track
// exists (Simplified or Traditional, labeled "Chinese" in the response),
// and returns null with 0 credits when no Chinese track is present. One
// call gets us the same hit as the old two-attempt cascade at the same
// price, with one fewer network roundtrip on miss. Downstream OpenCC
// normalizes Traditional → Simplified either way.

const ENDPOINT = "https://api.scrapecreators.com/v1/youtube/video/transcript";

function isZhLangName(name) {
  const c = String(name ?? "").toLowerCase();
  if (!c) return false;
  return c.includes("chinese") || c.includes("mandarin") || c.startsWith("zh");
}

export async function tryScrapeCreators(youtubeId) {
  const key = process.env.SCRAPECREATORS_API_KEY;
  if (!key) return { ok: false, reason: "no-key" };

  const params = new URLSearchParams({
    url: `https://www.youtube.com/watch?v=${youtubeId}`,
    language: "zh-Hans",
    cache_max_age: "7d",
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

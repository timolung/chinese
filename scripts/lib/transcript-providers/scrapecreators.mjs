// ScrapeCreators adapter.
//   GET https://api.scrapecreators.com/v1/youtube/video/transcript
//   Headers: x-api-key
//   Params:  url (required), language, original_audio, cache_max_age
// Pricing:  1 credit per returned transcript, 0 credits on miss or cache hit.
// Our use:  original_audio=true (all channels in feed-channels are zh-spoken),
//           cache_max_age=7d so blocklist retries within a week cost nothing.

const ENDPOINT = "https://api.scrapecreators.com/v1/youtube/video/transcript";

export async function tryScrapeCreators(youtubeId) {
  const key = process.env.SCRAPECREATORS_API_KEY;
  if (!key) return { ok: false, reason: "no-key" };

  const params = new URLSearchParams({
    url: `https://www.youtube.com/watch?v=${youtubeId}`,
    original_audio: "true",
    cache_max_age: "7d",
  });

  let res;
  try {
    res = await fetch(`${ENDPOINT}?${params}`, {
      headers: { "x-api-key": key },
    });
  } catch (e) {
    return { ok: false, reason: "network-error" };
  }

  if (res.status === 401 || res.status === 403) {
    return { ok: false, reason: "bad-key" };
  }
  if (res.status === 429) return { ok: false, reason: "quota-exhausted" };
  if (!res.ok) return { ok: false, reason: `http-${res.status}` };

  let body;
  try {
    body = await res.json();
  } catch {
    return { ok: false, reason: "bad-response" };
  }

  if (!body.transcript || !Array.isArray(body.transcript) || body.transcript.length === 0) {
    return { ok: false, reason: "no-zh-transcript" };
  }

  // Guard: if YouTube's original-audio detection resolved to a non-Chinese
  // track (rare but possible when a channel reuploads with another VO),
  // bail out so we don't ship English captions as Chinese.
  const langName = String(body.language ?? "").toLowerCase();
  if (langName && !langName.includes("chinese") && !langName.includes("mandarin") && !langName.includes("zh")) {
    return { ok: false, reason: "no-zh-transcript" };
  }

  const cues = body.transcript
    .filter((s) => s.text && String(s.text).trim())
    .map((s) => ({
      from_ms: Number(s.startMs),
      to_ms: Number(s.endMs),
      text: s.text,
    }));

  const creditsUsed = body.cached ? 0 : (Number(body.credits_charged) || 1);

  return {
    ok: true,
    lang: body.language || "zh",
    auto: false,
    cues,
    creditsUsed,
  };
}

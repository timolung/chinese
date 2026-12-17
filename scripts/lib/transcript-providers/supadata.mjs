// Supadata adapter.
//   GET https://api.supadata.ai/v1/youtube/transcript
//   Headers: x-api-key
//   Params:  videoId, lang (zh-Hans preferred — Supadata docs say the API
//            auto-falls-back to a default language if the requested one is
//            unavailable), text=false (we want timestamped segments)
// Pricing:  1 credit per request (plain transcript, not the translate
//            endpoint which bills 30 credits/min).

const ENDPOINT = "https://api.supadata.ai/v1/youtube/transcript";

function isZhLang(code) {
  const c = String(code ?? "").toLowerCase();
  return c.startsWith("zh") || c.startsWith("nan") || c.startsWith("hak");
}

export async function trySupadata(youtubeId) {
  const key = process.env.SUPADATA_API_KEY;
  if (!key) return { ok: false, reason: "no-key" };

  const params = new URLSearchParams({
    videoId: youtubeId,
    lang: "zh-Hans",
    text: "false",
  });

  let res;
  try {
    res = await fetch(`${ENDPOINT}?${params}`, {
      headers: { "x-api-key": key },
    });
  } catch {
    return { ok: false, reason: "network-error" };
  }

  if (res.status === 401 || res.status === 403) {
    return { ok: false, reason: "bad-key" };
  }
  if (res.status === 429) return { ok: false, reason: "quota-exhausted" };
  if (res.status === 404) return { ok: false, reason: "video-unavailable" };
  if (!res.ok) return { ok: false, reason: `http-${res.status}` };

  let body;
  try {
    body = await res.json();
  } catch {
    return { ok: false, reason: "bad-response" };
  }

  // Default-language fallback may return non-Chinese for English-captioned
  // uploads. Treat that as a miss so we don't ship English as Chinese.
  if (!isZhLang(body.lang)) {
    return { ok: false, reason: "no-zh-transcript" };
  }

  const content = body.content;
  if (!Array.isArray(content) || content.length === 0) {
    return { ok: false, reason: "no-zh-transcript" };
  }

  const cues = content
    .filter((seg) => seg.text && String(seg.text).trim())
    .map((seg) => {
      const from = Number(seg.offset) || 0;
      const dur = Number(seg.duration) || 0;
      return {
        from_ms: from,
        to_ms: from + dur,
        text: seg.text,
      };
    });

  return {
    ok: true,
    lang: body.lang,
    auto: false,
    cues,
    creditsUsed: 1,
  };
}

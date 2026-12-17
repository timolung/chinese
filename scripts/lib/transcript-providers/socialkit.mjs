// SocialKit adapter.
//   GET https://api.socialkit.dev/youtube/transcript?access_key=KEY&url=URL
// Response shape documented only via an example cURL — we parse defensively
// across the two common transcript shapes (array of segments or a single
// plain-text string). Treat plain-text as a miss: we need timestamps for
// the caption karaoke overlay.
// Pricing: assumed 1 credit per successful call. Monthly cap is only 20,
//          so this is the last provider in the chain.

const ENDPOINT = "https://api.socialkit.dev/youtube/transcript";

function isZhLang(code) {
  const c = String(code ?? "").toLowerCase();
  return c.startsWith("zh") || c.startsWith("nan") || c.startsWith("hak");
}

export async function trySocialKit(youtubeId) {
  const key = process.env.SOCIALKIT_API_KEY;
  if (!key) return { ok: false, reason: "no-key" };

  const params = new URLSearchParams({
    access_key: key,
    url: `https://www.youtube.com/watch?v=${youtubeId}`,
  });

  let res;
  try {
    res = await fetch(`${ENDPOINT}?${params}`);
  } catch {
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

  if (body.success === false) return { ok: false, reason: "no-zh-transcript" };

  const segs = body.transcript ?? body.segments ?? body.cues ?? body.data;
  if (!Array.isArray(segs) || segs.length === 0) {
    return { ok: false, reason: "no-zh-transcript" };
  }

  const lang = body.language ?? body.lang ?? body.detected_language;
  if (lang && !isZhLang(lang)) return { ok: false, reason: "no-zh-transcript" };

  // Normalise across shapes: {text,start,duration} seconds or
  // {text,startMs,endMs} ms or {text,offset,duration} ms.
  const cues = segs
    .filter((s) => s && s.text && String(s.text).trim())
    .map((s) => {
      let from;
      let to;
      if (s.startMs != null) {
        from = Number(s.startMs);
        to = Number(s.endMs);
      } else if (s.offset != null) {
        from = Number(s.offset);
        to = Number(s.offset) + Number(s.duration ?? 0);
      } else {
        from = Math.round(Number(s.start ?? 0) * 1000);
        to = from + Math.round(Number(s.duration ?? 0) * 1000);
      }
      return { from_ms: from, to_ms: to, text: s.text };
    })
    .filter((c) => Number.isFinite(c.from_ms) && Number.isFinite(c.to_ms));

  if (cues.length === 0) return { ok: false, reason: "no-zh-transcript" };

  return {
    ok: true,
    lang: lang || "zh",
    auto: false,
    cues,
    creditsUsed: 1,
  };
}

// Batched duration lookup via YouTube Data API v3 (videos.list).
// One HTTP call per 50 IDs; cost = 1 quota unit per call. Free tier is
// 10,000 units/day, so a feed run (~15–50 candidates) is nothing.
//
// Returns a Map<youtubeId, durationSeconds>. IDs that the API omits
// (private/deleted/404) are absent from the map — callers can decide
// to drop them or fall through to the watch-page scrape.
//
// No-op (returns empty Map) when YOUTUBE_API_KEY is unset — keeps the
// workflow usable without configuring the secret.

const ENDPOINT = "https://www.googleapis.com/youtube/v3/videos";
const BATCH = 50;

// ISO 8601 duration → seconds. YouTube only emits PT…H…M…S form.
export function iso8601ToSeconds(iso) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso ?? "");
  if (!m) return null;
  const h = Number(m[1] ?? 0);
  const min = Number(m[2] ?? 0);
  const s = Number(m[3] ?? 0);
  return h * 3600 + min * 60 + s;
}

export async function fetchDurations(youtubeIds, { apiKey } = {}) {
  const key = apiKey ?? process.env.YOUTUBE_API_KEY;
  const out = new Map();
  if (!key || youtubeIds.length === 0) return out;

  const unique = [...new Set(youtubeIds)];
  for (let i = 0; i < unique.length; i += BATCH) {
    const chunk = unique.slice(i, i + BATCH);
    const url = `${ENDPOINT}?part=contentDetails&id=${chunk.join(",")}&key=${key}`;
    const res = await fetch(url);
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`videos.list HTTP ${res.status}: ${body.slice(0, 200)}`);
    }
    const json = await res.json();
    for (const item of json.items ?? []) {
      const s = iso8601ToSeconds(item.contentDetails?.duration);
      if (s != null) out.set(item.id, s);
    }
  }
  return out;
}

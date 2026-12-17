// Lightweight metadata fetch for a YouTube video. Scrapes the public
// watch page's ytInitialPlayerResponse for duration + title. Nothing
// else — the actual transcript is pulled via youtube-transcript-api
// in scripts/youtube_transcript.py (that library handles innertube
// signatures correctly, where a raw baseUrl GET comes back 200/empty).

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 " +
  "(KHTML, like Gecko) Version/17.1 Safari/605.1.15";
const COMMON_HEADERS = {
  "user-agent": UA,
  "accept-language": "en-US,en;q=0.9",
  accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
};

function extractPlayerResponse(html) {
  const marker = "var ytInitialPlayerResponse = ";
  const i = html.indexOf(marker);
  if (i < 0) throw new Error("no ytInitialPlayerResponse marker");
  const start = html.indexOf("{", i);
  if (start < 0) throw new Error("no opening brace after marker");
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let j = start; j < html.length; j++) {
    const ch = html[j];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return JSON.parse(html.slice(start, j + 1));
    }
  }
  throw new Error("could not find close of ytInitialPlayerResponse");
}

export async function fetchWatchMetadata(youtubeId) {
  const watchUrl = `https://www.youtube.com/watch?v=${youtubeId}&hl=en`;
  const htmlRes = await fetch(watchUrl, { headers: COMMON_HEADERS });
  if (!htmlRes.ok) throw new Error(`watch HTTP ${htmlRes.status}`);
  const html = await htmlRes.text();

  const player = extractPlayerResponse(html);
  const vd = player.videoDetails || {};
  return {
    durationS: vd.lengthSeconds ? Number(vd.lengthSeconds) : null,
    title: vd.title ?? null,
  };
}

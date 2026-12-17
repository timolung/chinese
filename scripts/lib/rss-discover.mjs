// YouTube channel discovery via RSS. No API key, no auth, no cookies.
// The RSS endpoint (https://www.youtube.com/feeds/videos.xml?channel_id=UC...)
// returns the latest ~15 uploads (both long-form and Shorts).
//
// Resolving @handle → UCid is done once per channel via yt-dlp metadata and
// persisted back into data/feed-channels.json so later runs skip the lookup.

import { writeFileSync } from "node:fs";

const RSS_BASE = "https://www.youtube.com/feeds/videos.xml?channel_id=";
const HANDLE_URL = (handle) => `https://www.youtube.com/${handle}`;

// Pull <entry>...</entry> blocks and extract id/title/published without a
// dependency. YouTube's schema is stable; regex is fine here.
function parseFeedXml(xml) {
  const entries = [];
  const entryRe = /<entry>([\s\S]*?)<\/entry>/g;
  let m;
  while ((m = entryRe.exec(xml)) !== null) {
    const body = m[1];
    const id = /<yt:videoId>([^<]+)<\/yt:videoId>/.exec(body)?.[1];
    const title = /<title>([\s\S]*?)<\/title>/.exec(body)?.[1]?.trim();
    const published = /<published>([^<]+)<\/published>/.exec(body)?.[1];
    if (id && title) {
      entries.push({
        youtubeId: id,
        title: decodeEntities(title),
        publishedAt: published ?? null,
      });
    }
  }
  return entries;
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) =>
      String.fromCodePoint(parseInt(h, 16)),
    )
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)));
}

// Resolve @handle to UCid by scraping the channel page HTML. The embedded
// ytInitialData/ytcfg JSON always carries "channelId":"UC..." / "externalId".
// This avoids yt-dlp's playlist-walker, which can fail when the channel's
// most recent uploads are members-only.
async function resolveChannelId(handle) {
  const res = await fetch(HANDLE_URL(handle), {
    headers: {
      "user-agent":
        "Mozilla/5.0 (compatible; chinese-feed-refresher/1.0; +resolve)",
      "accept-language": "en-US,en;q=0.9",
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  const m =
    /"channelId":"(UC[\w-]{20,})"/.exec(html) ||
    /"externalId":"(UC[\w-]{20,})"/.exec(html) ||
    /channel\/(UC[\w-]{20,})/.exec(html);
  if (!m) throw new Error(`channelId not found in HTML for ${handle}`);
  return m[1];
}

async function fetchRss(channelId) {
  const res = await fetch(RSS_BASE + channelId, {
    headers: {
      // RSS is public but a UA helps avoid edge-caching quirks.
      "user-agent": "Mozilla/5.0 (compatible; chinese-feed-refresher/1.0)",
    },
  });
  if (!res.ok) {
    throw new Error(`RSS ${channelId} HTTP ${res.status}`);
  }
  return await res.text();
}

// Hydrate any channel missing channel_id, persist to disk. Returns the
// updated channel list.
export async function ensureChannelIds(channels, channelsJsonPath) {
  let mutated = false;
  for (const ch of channels) {
    if (ch.channel_id) continue;
    try {
      const id = await resolveChannelId(ch.handle);
      ch.channel_id = id;
      mutated = true;
      console.log(`  resolved ${ch.handle} → ${id}`);
    } catch (e) {
      console.log(`  ! failed to resolve ${ch.handle}: ${e.message}`);
    }
  }
  if (mutated) {
    writeFileSync(channelsJsonPath, JSON.stringify(channels, null, 2) + "\n");
  }
  return channels;
}

// Fetch latest entries for a single channel. Throws on network failure.
export async function discoverChannel(channel) {
  if (!channel.channel_id) {
    throw new Error(`channel ${channel.handle} missing channel_id`);
  }
  const xml = await fetchRss(channel.channel_id);
  return parseFeedXml(xml);
}

import { useMemo } from "react";
import { Link } from "react-router-dom";
import videosData from "../../data/videos.json";
import feedData from "../../data/feed.json";
import { useStarredVideos } from "../data/useStarredVideos.ts";

type VideoEntry = {
  id: string;
  youtube_id: string;
  title_zh: string;
  title_en: string;
  section: string;
  hsk_floor: 1 | 2 | 3;
  duration_s: number;
};

const manuallyImported = videosData as VideoEntry[];
const feed = feedData as VideoEntry[];

export function Video() {
  const { starred } = useStarredVideos();

  // Starred feed entries + everything manually imported, deduped.
  // Manually-imported entries win if the same id is in both lists
  // (the import script sets a cleaner title_en than the feed default).
  const entries = useMemo(() => {
    const byId = new Map<string, VideoEntry>();
    for (const f of feed) {
      if (starred.has(f.id)) byId.set(f.id, f);
    }
    for (const m of manuallyImported) byId.set(m.id, m);
    return [...byId.values()];
  }, [starred]);

  const bySection = useMemo(() => {
    const map = new Map<string, VideoEntry[]>();
    for (const v of entries) {
      if (!map.has(v.section)) map.set(v.section, []);
      map.get(v.section)!.push(v);
    }
    return [...map.entries()];
  }, [entries]);

  if (entries.length === 0) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Saved</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Videos you've starred.
          </p>
        </div>
        <div className="rounded-lg border border-dashed border-neutral-800 bg-neutral-950 p-6 text-sm text-neutral-400">
          Nothing starred yet. Head to{" "}
          <Link to="/feed" className="underline">
            Feed
          </Link>{" "}
          and tap ☆ on a video to save it here.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Saved</h1>
        <p className="mt-1 text-sm text-neutral-400">
          {entries.length} video{entries.length === 1 ? "" : "s"}. Press and
          hold a word for pinyin + meaning.
        </p>
      </div>
      {bySection.map(([section, list]) => (
        <section key={section} className="space-y-2">
          <h2 className="text-sm font-medium uppercase tracking-wide text-neutral-400">
            {section}
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {list.map((v) => (
              <li key={v.id}>
                <Link
                  to={`/video/${v.id}`}
                  className="flex gap-3 rounded-lg border border-neutral-800 bg-neutral-900 p-3 transition hover:border-neutral-700"
                >
                  <img
                    src={`https://i.ytimg.com/vi/${v.youtube_id}/mqdefault.jpg`}
                    alt=""
                    className="h-16 w-28 shrink-0 rounded object-cover"
                    loading="lazy"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{v.title_zh}</div>
                    <div className="truncate text-xs text-neutral-400">
                      {v.title_en}
                    </div>
                    <div className="mt-1 flex gap-2 text-[11px] text-neutral-500">
                      <span className="rounded bg-neutral-800 px-1.5 py-0.5">
                        HSK {v.hsk_floor}+
                      </span>
                      <span>{formatDuration(v.duration_s)}</span>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function formatDuration(s: number) {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, "0")}`;
}

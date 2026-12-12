import { useCallback, useEffect, useRef, useState } from "react";
import { YouTubePlayer, type PlayerApi } from "../video/YouTubePlayer.tsx";
import { CurrentCueStrip } from "../video/CurrentCueStrip.tsx";
import { WordPopup } from "../video/WordPopup.tsx";
import { useCaptions } from "../video/useCaptions.ts";
import type { CaptionToken } from "../video/types.ts";
import { useSpeedPref } from "../video/useSpeedPref.ts";
import { useStarredVideos } from "../data/useStarredVideos.ts";

export type FeedEntry = {
  id: string;
  youtube_id: string;
  title_zh: string;
  title_en: string;
  section: string;
  duration_s: number;
  channel_handle?: string;
};

type Props = {
  entry: FeedEntry;
  active: boolean; // this entry is the one currently in viewport
  mount: boolean;  // actually mount the YouTube iframe (vs placeholder)
  muted: boolean;
};

const REWIND_ON_CLOSE_S = 0.25;

export function FeedItem({ entry, active, mount, muted }: Props) {
  const { captions } = useCaptions(entry.id);
  const [currentTime, setCurrentTime] = useState(0);
  const [pressedToken, setPressedToken] = useState<CaptionToken | null>(null);
  const playerApi = useRef<PlayerApi | null>(null);
  const { has, toggle } = useStarredVideos();
  const [speed] = useSpeedPref();

  const handleReady = useCallback(
    (api: PlayerApi) => {
      playerApi.current = api;
      if (active) api.play();
      else api.pause();
    },
    [active],
  );

  useEffect(() => {
    const api = playerApi.current;
    if (!api) return;
    if (muted) api.mute();
    else api.unMute();
  }, [muted]);

  useEffect(() => {
    const api = playerApi.current;
    if (!api) return;
    if (active) api.play();
    else api.pause();
  }, [active]);

  useEffect(() => {
    playerApi.current?.setPlaybackRate(speed);
  }, [speed]);

  const handleTokenTap = useCallback((token: CaptionToken) => {
    setPressedToken((prev) => {
      if (prev === token) {
        const api = playerApi.current;
        if (api) {
          const now = api.getCurrentTime();
          api.seekTo(Math.max(0, now - REWIND_ON_CLOSE_S));
          api.play();
        }
        return null;
      }
      playerApi.current?.pause();
      return token;
    });
  }, []);

  const closePopupAndResume = useCallback(() => {
    const api = playerApi.current;
    if (api) {
      const now = api.getCurrentTime();
      api.seekTo(Math.max(0, now - REWIND_ON_CLOSE_S));
      api.play();
    }
    setPressedToken(null);
  }, []);

  const starred = has(entry.id);

  return (
    <section
      className="relative flex h-[calc(100dvh-var(--header-h))] snap-start snap-always flex-col gap-3 bg-neutral-950 p-3"
      style={{ scrollSnapStop: "always" }}
    >
      <div className="flex min-h-0 flex-1 items-center justify-center">
        {mount ? (
          <YouTubePlayer
            youtubeId={entry.youtube_id}
            onTime={setCurrentTime}
            onReady={handleReady}
            autoplay={active}
            muted={muted}
            playbackRate={speed}
            fill
          />
        ) : (
          <div
            className="h-full w-full overflow-hidden rounded-lg bg-black bg-cover bg-center"
            style={{
              backgroundImage: `url(https://i.ytimg.com/vi/${entry.youtube_id}/mqdefault.jpg)`,
            }}
          />
        )}
      </div>
      {captions ? (
        <CurrentCueStrip
          cues={captions.cues}
          currentTime={currentTime}
          activeToken={pressedToken}
          onTokenTap={handleTokenTap}
        />
      ) : (
        <div className="flex min-h-[4.5rem] items-center justify-center rounded-lg border border-neutral-800 bg-neutral-950 p-4 text-sm text-neutral-500">
          {mount ? "Loading captions…" : "·"}
        </div>
      )}
      <div className="flex items-center justify-between gap-2 text-xs text-neutral-400">
        <div className="min-w-0 flex-1 truncate">
          <div className="truncate text-neutral-200">{entry.title_zh}</div>
          <div className="truncate text-neutral-500">
            {entry.channel_handle ?? ""} · {entry.section}
          </div>
        </div>
        <button
          onClick={() => toggle(entry.id)}
          aria-label={starred ? "Unstar" : "Star"}
          className={
            "shrink-0 rounded border px-3 py-2 text-base transition " +
            (starred
              ? "border-amber-700 bg-amber-900/40 text-amber-200"
              : "border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700")
          }
        >
          {starred ? "★" : "☆"}
        </button>
      </div>
      {pressedToken && (
        <>
          <div
            onClick={closePopupAndResume}
            className="fixed inset-0 z-40 bg-black/40"
          />
          <WordPopup token={pressedToken} onClose={closePopupAndResume} />
        </>
      )}
    </section>
  );
}

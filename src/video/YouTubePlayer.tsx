import { useEffect, useRef } from "react";

// Minimal YT IFrame API wrapper. Loads the iframe_api script lazily
// (idempotent across remounts), creates a YT.Player, polls currentTime
// at ~10 Hz for caption sync, and exposes play/pause imperatively.

type YTPlayer = {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  mute: () => void;
  unMute: () => void;
  setPlaybackRate: (rate: number) => void;
  destroy: () => void;
};

export type PlayerApi = {
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  getCurrentTime: () => number;
  mute: () => void;
  unMute: () => void;
  setPlaybackRate: (rate: number) => void;
};

type Props = {
  youtubeId: string;
  onTime: (seconds: number) => void;
  onReady?: (api: PlayerApi) => void;
  autoplay?: boolean;
  muted?: boolean;
  playbackRate?: number;
  // When true, drop the fixed 16:9 aspect and fill the parent. The
  // parent must have a bounded height (flex-1 inside a flex-col, or
  // explicit height). Useful for vertical-video feeds.
  fill?: boolean;
};

let apiLoading: Promise<void> | null = null;

function loadApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const w = window as unknown as { YT?: { Player: unknown } };
  if (w.YT && w.YT.Player) return Promise.resolve();
  if (apiLoading) return apiLoading;
  apiLoading = new Promise<void>((resolve) => {
    const prev = (window as unknown as { onYouTubeIframeAPIReady?: () => void })
      .onYouTubeIframeAPIReady;
    (
      window as unknown as { onYouTubeIframeAPIReady?: () => void }
    ).onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.body.appendChild(tag);
  });
  return apiLoading;
}

export function YouTubePlayer({
  youtubeId,
  onTime,
  onReady,
  autoplay = false,
  muted = false,
  playbackRate = 1,
  fill = false,
}: Props) {
  const divRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const tickRef = useRef<number | null>(null);

  useEffect(() => {
    let destroyed = false;
    loadApi().then(() => {
      if (destroyed || !divRef.current) return;
      const YT = (window as unknown as { YT: { Player: new (...args: unknown[]) => YTPlayer } })
        .YT;
      playerRef.current = new YT.Player(divRef.current, {
        videoId: youtubeId,
        playerVars: {
          playsinline: 1,
          modestbranding: 1,
          rel: 0,
          autoplay: autoplay ? 1 : 0,
          mute: muted ? 1 : 0,
        },
        events: {
          onReady: () => {
            if (muted) playerRef.current?.mute();
            else playerRef.current?.unMute();
            playerRef.current?.setPlaybackRate(playbackRate);
            if (autoplay) playerRef.current?.playVideo();
            onReady?.({
              play: () => playerRef.current?.playVideo(),
              pause: () => playerRef.current?.pauseVideo(),
              seekTo: (s: number) => playerRef.current?.seekTo(s, true),
              getCurrentTime: () => playerRef.current?.getCurrentTime() ?? 0,
              mute: () => playerRef.current?.mute(),
              unMute: () => playerRef.current?.unMute(),
              setPlaybackRate: (r: number) =>
                playerRef.current?.setPlaybackRate(r),
            });
            tickRef.current = window.setInterval(() => {
              const t = playerRef.current?.getCurrentTime() ?? 0;
              onTime(t);
            }, 100);
          },
        },
      });
    });
    return () => {
      destroyed = true;
      if (tickRef.current !== null) {
        clearInterval(tickRef.current);
        tickRef.current = null;
      }
      try {
        playerRef.current?.destroy();
      } catch {
        // player not fully initialized
      }
      playerRef.current = null;
    };
    // youtubeId is intentionally a one-time mount dep — swapping videos
    // means navigating to a new route
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtubeId]);

  return (
    <div
      className={
        fill
          ? "h-full w-full overflow-hidden rounded-lg bg-black"
          : "aspect-video overflow-hidden rounded-lg bg-black"
      }
    >
      <div ref={divRef} className="h-full w-full" />
    </div>
  );
}

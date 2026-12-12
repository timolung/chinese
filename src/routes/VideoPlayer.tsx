import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, Navigate, Link } from "react-router-dom";
import videosData from "../../data/videos.json";
import feedData from "../../data/feed.json";
import { YouTubePlayer, type PlayerApi } from "../video/YouTubePlayer.tsx";
import { CurrentCueStrip } from "../video/CurrentCueStrip.tsx";
import { WordPopup } from "../video/WordPopup.tsx";
import { useCaptions } from "../video/useCaptions.ts";
import type { CaptionToken } from "../video/types.ts";
import { useSpeedPref } from "../video/useSpeedPref.ts";
import { SpeedButton } from "../video/SpeedButton.tsx";

type VideoEntry = {
  id: string;
  youtube_id: string;
  title_zh: string;
  title_en: string;
  section: string;
  hsk_floor: 1 | 2 | 3;
  duration_s: number;
};

const videos = videosData as VideoEntry[];
const feed = feedData as VideoEntry[];

export function VideoPlayer() {
  const { id } = useParams<{ id: string }>();
  // Lookup from either source. Manual imports win on duplicate ids.
  const video =
    videos.find((v) => v.id === id) ?? feed.find((v) => v.id === id);
  const { captions, error } = useCaptions(id);

  const [currentTime, setCurrentTime] = useState(0);
  const [pressedToken, setPressedToken] = useState<CaptionToken | null>(null);
  const [speed] = useSpeedPref();

  const playerApi = useRef<PlayerApi | null>(null);
  const REWIND_ON_CLOSE_S = 0.25;

  const handleReady = useCallback((api: PlayerApi) => {
    playerApi.current = api;
  }, []);

  useEffect(() => {
    playerApi.current?.setPlaybackRate(speed);
  }, [speed]);

  const closePopupAndResume = useCallback(() => {
    const api = playerApi.current;
    if (api) {
      const now = api.getCurrentTime();
      api.seekTo(Math.max(0, now - REWIND_ON_CLOSE_S));
      api.play();
    }
    setPressedToken(null);
  }, []);

  const handleTokenTap = useCallback(
    (token: CaptionToken) => {
      setPressedToken((prev) => {
        if (prev === token) {
          // Same word tapped again: close + resume
          const api = playerApi.current;
          if (api) {
            const now = api.getCurrentTime();
            api.seekTo(Math.max(0, now - REWIND_ON_CLOSE_S));
            api.play();
          }
          return null;
        }
        // Opening (or switching to) a new word: pause
        playerApi.current?.pause();
        return token;
      });
    },
    [],
  );

  if (!video) return <Navigate to="/video" replace />;

  return (
    <div className="space-y-3">
      <Link
        to="/video"
        className="inline-block text-sm text-neutral-400 hover:text-neutral-200"
      >
        ← Watch
      </Link>
      <YouTubePlayer
        youtubeId={video.youtube_id}
        onTime={setCurrentTime}
        onReady={handleReady}
        playbackRate={speed}
      />
      {error ? (
        <div className="rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-200">
          Captions failed to load: {error.message}
        </div>
      ) : !captions ? (
        <div className="flex min-h-[4.5rem] items-center justify-center rounded-lg border border-neutral-800 bg-neutral-950 p-4 text-sm text-neutral-500">
          Loading captions…
        </div>
      ) : (
        <CurrentCueStrip
          cues={captions.cues}
          currentTime={currentTime}
          activeToken={pressedToken}
          onTokenTap={handleTokenTap}
        />
      )}
      <div className="flex justify-end">
        <SpeedButton />
      </div>
      <div className="text-xs text-neutral-500">
        {video.title_zh} · {video.title_en} · HSK {video.hsk_floor}+
      </div>
      {pressedToken && (
        <>
          {/* Tap-outside backdrop to close + resume */}
          <div
            onClick={closePopupAndResume}
            className="fixed inset-0 z-40 bg-black/40"
          />
          <WordPopup token={pressedToken} onClose={closePopupAndResume} />
        </>
      )}
    </div>
  );
}

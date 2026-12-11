import { useEffect, useRef, useState } from "react";
import feedData from "../../data/feed.json";
import { FeedItem, type FeedEntry } from "../feed/FeedItem.tsx";
import { useAudioPref } from "../feed/useAudioPref.ts";
import { SpeedButton } from "../video/SpeedButton.tsx";

const entries = feedData as FeedEntry[];

export function Feed() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [muted, setMuted, interacted] = useAudioPref();
  const [showUnmutePrompt, setShowUnmutePrompt] = useState(!interacted);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const items = Array.from(el.querySelectorAll<HTMLElement>("[data-feed-idx]"));
    if (items.length === 0) return;

    const obs = new IntersectionObserver(
      (entriesSeen) => {
        for (const e of entriesSeen) {
          if (e.isIntersecting && e.intersectionRatio >= 0.5) {
            const idx = parseInt(
              (e.target as HTMLElement).dataset.feedIdx ?? "0",
              10,
            );
            setActiveIdx(idx);
          }
        }
      },
      { root: el, threshold: [0.5] },
    );
    for (const i of items) obs.observe(i);
    return () => obs.disconnect();
  }, []);

  if (entries.length === 0) {
    return (
      <div className="space-y-4 p-4">
        <h1 className="text-3xl font-semibold tracking-tight">Feed</h1>
        <div className="rounded-lg border border-dashed border-neutral-800 bg-neutral-950 p-6 text-sm text-neutral-400">
          No feed items yet. The daily refresh workflow populates this.
          See <code>.github/workflows/refresh-feed.yml</code>.
        </div>
      </div>
    );
  }

  const handleUnmute = () => {
    setMuted(false);
    setShowUnmutePrompt(false);
  };

  return (
    <>
      <div
        ref={containerRef}
        className="h-[calc(100dvh-3.75rem)] snap-y snap-mandatory overflow-y-scroll"
        style={{ scrollSnapType: "y mandatory" }}
      >
        {entries.map((entry, i) => (
          <div key={entry.id} data-feed-idx={i}>
            <FeedItem
              entry={entry}
              active={i === activeIdx}
              mount={Math.abs(i - activeIdx) <= 1}
              muted={muted}
            />
          </div>
        ))}
      </div>

      {/* Persistent mute + speed controls */}
      <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2">
        <SpeedButton />
        <button
          onClick={() => setMuted(!muted)}
          aria-label={muted ? "Unmute" : "Mute"}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-700 bg-neutral-900/80 text-xl text-neutral-100 backdrop-blur"
        >
          {muted ? "🔇" : "🔊"}
        </button>
      </div>

      {/* First-visit unmute overlay */}
      {showUnmutePrompt && (
        <button
          onClick={handleUnmute}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 text-neutral-100"
        >
          <div className="flex flex-col items-center gap-2 rounded-lg bg-neutral-900 px-8 py-6 shadow-2xl">
            <div className="text-4xl">🔈</div>
            <div className="text-lg">Tap to unmute</div>
            <div className="text-xs text-neutral-400">
              (iPhone needs one tap to allow sound)
            </div>
          </div>
        </button>
      )}
    </>
  );
}

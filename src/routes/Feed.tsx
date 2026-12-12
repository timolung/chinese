import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import feedData from "../../data/feed.json";
import { FeedItem, type FeedEntry } from "../feed/FeedItem.tsx";
import { useAudioPref } from "../feed/useAudioPref.ts";
import { useFeedPosition } from "../feed/useFeedPosition.ts";
import { SpeedButton } from "../video/SpeedButton.tsx";

const entries = feedData as FeedEntry[];

export function Feed() {
  const ids = useMemo(() => entries.map((e) => e.id), []);
  const { initialIdx, savePosition } = useFeedPosition(ids);
  const [activeIdx, setActiveIdx] = useState(initialIdx);
  const [muted, setMuted, interacted] = useAudioPref();
  const [showUnmutePrompt, setShowUnmutePrompt] = useState(!interacted);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const restoredRef = useRef(false);
  const wrappingRef = useRef(false);

  // Scroll to saved position *before* paint, so the intersection
  // observer never sees entry 0 as "the active one" and thereby never
  // clobbers the stored index. useLayoutEffect runs synchronously
  // after the DOM is updated but before the browser paints.
  useLayoutEffect(() => {
    if (restoredRef.current) return;
    if (entries.length === 0) {
      restoredRef.current = true;
      return;
    }
    if (initialIdx > 0) {
      const el = containerRef.current;
      const target = el?.querySelector<HTMLElement>(
        `[data-feed-idx="${initialIdx}"]`,
      );
      if (target) {
        try {
          target.scrollIntoView({ block: "start", behavior: "auto" });
        } catch {
          // scrollIntoView unsupported — accept default position
        }
      }
    }
    restoredRef.current = true;
  }, [initialIdx]);

  // Observe which entry is in the viewport.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const items = Array.from(
      el.querySelectorAll<HTMLElement>("[data-feed-idx]"),
    );
    if (items.length === 0) return;

    const obs = new IntersectionObserver(
      (observed) => {
        for (const o of observed) {
          if (!o.isIntersecting || o.intersectionRatio < 0.5) continue;
          const rawIdx = (o.target as HTMLElement).dataset.feedIdx;
          const idx = rawIdx ? parseInt(rawIdx, 10) : 0;
          if (!Number.isFinite(idx)) continue;
          setActiveIdx(idx);
          // Don't save during the initial restore scroll or the
          // wrap-to-top scroll — both would overwrite the intended
          // target index with intermediate values.
          if (restoredRef.current && !wrappingRef.current) {
            savePosition(idx);
          }
        }
      },
      { root: el, threshold: [0.5] },
    );
    for (const i of items) obs.observe(i);
    return () => obs.disconnect();
  }, [savePosition]);

  // Cycle: when the "end sentinel" enters the viewport, smooth-scroll
  // back to the first entry. Debounced via wrappingRef so one trigger
  // doesn't retrigger during the return scroll.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const sentinel = el.querySelector<HTMLElement>("[data-feed-end]");
    if (!sentinel) return;

    const obs = new IntersectionObserver(
      (observed) => {
        for (const o of observed) {
          if (!o.isIntersecting || o.intersectionRatio < 0.5) continue;
          if (wrappingRef.current) return;
          wrappingRef.current = true;
          const first = el.querySelector<HTMLElement>('[data-feed-idx="0"]');
          if (first) {
            try {
              first.scrollIntoView({ block: "start", behavior: "smooth" });
            } catch {
              el.scrollTop = 0;
            }
          }
          setActiveIdx(0);
          savePosition(0);
          // Release the lock after the scroll settles.
          window.setTimeout(() => {
            wrappingRef.current = false;
          }, 800);
        }
      },
      { root: el, threshold: [0.5] },
    );
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, [savePosition]);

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
        className="-mx-4 -my-6 h-[calc(100dvh-var(--header-h))] snap-y snap-mandatory overflow-y-scroll"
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
        {/* End-of-feed sentinel: entering this snaps back to first */}
        <div
          data-feed-end
          className="flex h-[calc(100dvh-var(--header-h))] snap-start items-center justify-center bg-neutral-950 text-sm text-neutral-500"
        >
          Back to the top…
        </div>
      </div>

      {/* Persistent mute + speed (top-left so they don't cover the
          caption strip at the bottom of each feed item) */}
      <div className="fixed left-4 top-16 z-30 flex items-center gap-2">
        <SpeedButton />
        <button
          onClick={() => setMuted(!muted)}
          aria-label={muted ? "Unmute" : "Mute"}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-700 bg-neutral-900/80 text-xl text-neutral-100 backdrop-blur"
        >
          {muted ? "🔇" : "🔊"}
        </button>
      </div>

      {/* Position indicator (fixed top-right) */}
      <div className="fixed right-4 top-16 z-30 rounded-full border border-neutral-700 bg-neutral-900/80 px-3 py-1 text-xs tabular-nums text-neutral-300 backdrop-blur">
        {activeIdx + 1} / {entries.length}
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

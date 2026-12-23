// Keeps the character being read on screen, until the user scrolls away.
// Pressing play or skip calls `follow` to start following again.

import { useCallback, useEffect, useRef } from "react";
import type { Reading } from "./useStoryPlayer.ts";

const TOP = 140; // under the site header and the player bar
const BOTTOM = 130; // above a lesson's bar

export function useFollowReading(reading: Reading | null, playing: boolean) {
  const following = useRef(true);
  const scrolledAt = useRef(0);

  useEffect(() => {
    if (!playing) return;
    following.current = true;
    const leave = () => (following.current = false);
    window.addEventListener("wheel", leave, { passive: true });
    window.addEventListener("touchmove", leave, { passive: true });
    return () => {
      window.removeEventListener("wheel", leave);
      window.removeEventListener("touchmove", leave);
    };
  }, [playing]);

  useEffect(() => {
    if (!playing || !following.current) return;
    if (Date.now() - scrolledAt.current < 700) return; // still scrolling
    const el = document.querySelector("[data-reading]");
    if (!el) return;
    const { top, bottom } = el.getBoundingClientRect();
    if (top >= TOP && bottom <= window.innerHeight - BOTTOM) return;
    scrolledAt.current = Date.now();
    el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [playing, reading?.paragraph, reading?.start, reading?.char]);

  const follow = useCallback(() => {
    following.current = true;
  }, []);
  return { follow };
}

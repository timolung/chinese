// Whether the open story is being read: scrolled down half a screen.

import { useEffect, useState } from "react";

export function useStarted(storyId: string | undefined): boolean {
  const [startedId, setStartedId] = useState<string>();
  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY > window.innerHeight / 2) setStartedId(storyId);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [storyId]);
  return storyId !== undefined && startedId === storyId;
}

// The player for a story shown in parts: when one part has been read, or the
// user turns to another while listening, reading goes on in the new part.

import { useEffect, useRef } from "react";
import { useFollowReading } from "./useFollowReading.ts";
import { useStoryPlayer } from "./useStoryPlayer.ts";

// `paragraphs`: the open part's. Must keep its identity between renders.
export function usePartsPlayer(
  paragraphs: string[],
  { part, count, goTo }: { part: number; count: number; goTo: (part: number) => void },
) {
  const readOn = useRef(false);

  const player = useStoryPlayer(paragraphs, () => {
    if (part + 1 >= count) return;
    readOn.current = true;
    goTo(part + 1);
  });
  const { follow } = useFollowReading(player.reading, player.state.playing);

  const { playFrom } = player;
  useEffect(() => {
    if (!readOn.current) return;
    readOn.current = false;
    follow();
    playFrom(0);
  }, [paragraphs, playFrom, follow]);

  return {
    player,
    follow,
    turnTo(next: number) {
      readOn.current = player.state.playing;
      goTo(next);
    },
  };
}

// Music for a game, while `playing`. `pace` says how intense it should be right
// now, from 0 to 1. Call it after the effects that `pace` depends on.

import { useEffect, useRef } from "react";
import { useSoundPrefs } from "../settings/useSoundPref.ts";
import { startMusic, stopMusic } from "./music.ts";

export function useGameMusic(playing: boolean, pace: () => number): void {
  const on = useSoundPrefs().gameMusic && playing;
  const latest = useRef(pace);
  useEffect(() => {
    latest.current = pace;
  });
  useEffect(() => {
    if (!on) return;
    startMusic(() => latest.current());
    return stopMusic;
  }, [on]);
}

// Connects the player to the browser: speech, saved speed, keeping the screen
// on, and stopping when the page is hidden or left.

import { useEffect, useMemo, useRef, useState } from "react";
import { isSpeechAvailable, speak, stopSpeaking } from "../speech/speak.ts";
import { toPieces, type Piece } from "./pieces.ts";
import { createPlayer, type PlayerState, type Voice } from "./player.ts";

// Slow steps are far apart because an iPhone's voice barely changes between
// close ones.
export const SPEEDS = [
  { value: 0.3, label: "0.3×" },
  { value: 0.6, label: "0.6×" },
  { value: 1, label: "1×" },
  { value: 1.2, label: "1.2×" },
  { value: 1.4, label: "1.4×" },
] as const;

const SPEED_KEY = "story.speed.v1";
const IDLE: PlayerState = { open: false, playing: false, index: 0, char: null };

function savedSpeed(): number {
  try {
    const n = Number(localStorage.getItem(SPEED_KEY));
    if (SPEEDS.some((s) => s.value === n)) return n;
  } catch {
    /* ignore */
  }
  return 1;
}

// speak() announces itself so other sounds stop; this tells ours apart.
let ownSpeech = false;

const voice: Voice = {
  speak(text, { speed, queued, onStart, onWord, onEnd }) {
    ownSpeech = true;
    speak(text, { rate: speed, queued, onStart, onWord, onEnd });
    ownSpeech = false;
  },
  stop: stopSpeaking,
};

// What to highlight, as positions in the paragraph's text.
export type Reading = {
  paragraph: number;
  start: number;
  end: number;
  char: number | null;
};

export type StoryPlayer = {
  available: boolean;
  state: PlayerState;
  reading: Reading | null;
  total: number;
  speed: number;
  play: () => void;
  playFrom: (paragraph: number) => void;
  pause: () => void;
  close: () => void;
  skip: (by: number) => void;
  setSpeed: (speed: number) => void;
};

function readingAt(piece: Piece | undefined, s: PlayerState): Reading | null {
  if (!s.open || !piece) return null;
  const { paragraph, start, end } = piece;
  return { paragraph, start, end, char: s.char === null ? null : start + s.char };
}

// `paragraphs` must keep its identity between renders.
export function useStoryPlayer(paragraphs: string[], onFinish?: () => void): StoryPlayer {
  const finished = useRef(onFinish);
  useEffect(() => {
    finished.current = onFinish;
  });
  const [state, setState] = useState(IDLE);
  const [speed, setSpeed] = useState(savedSpeed);
  const pieces = useMemo(() => toPieces(paragraphs), [paragraphs]);
  const player = useMemo(
    () => createPlayer(pieces, voice, savedSpeed(), setState, () => finished.current?.()),
    [pieces],
  );

  useEffect(() => {
    const onHidden = () => document.hidden && player.pause();
    const onOtherSpeech = () => !ownSpeech && player.pause();
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("app:speak-start", onOtherSpeech);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("app:speak-start", onOtherSpeech);
      player.close();
    };
  }, [player]);

  // The voice stops when the phone sleeps, so keep the screen on.
  useEffect(() => {
    if (!state.playing || !("wakeLock" in navigator)) return;
    const lock = navigator.wakeLock.request("screen").catch(() => null);
    return () => void lock.then((l) => l?.release());
  }, [state.playing]);

  // Stable, so paragraphs that aren't being read don't re-render.
  const controls = useMemo(
    () => ({
      play: () => player.play(),
      playFrom: (paragraph: number) =>
        player.play(pieces.findIndex((p) => p.paragraph >= paragraph)),
      pause: player.pause,
      close: player.close,
      skip: player.skip,
      setSpeed(next: number) {
        setSpeed(next);
        player.setSpeed(next);
        try {
          localStorage.setItem(SPEED_KEY, String(next));
        } catch {
          /* ignore */
        }
      },
    }),
    [player, pieces],
  );

  return {
    available: isSpeechAvailable() && pieces.length > 0,
    state,
    reading: readingAt(pieces[state.index], state),
    total: pieces.length,
    speed,
    ...controls,
  };
}

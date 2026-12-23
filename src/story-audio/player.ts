// Reads pieces aloud one after another. Knows nothing about the page or the
// browser's speech: those are passed in.

import { createCharClock } from "./charClock.ts";
import type { Piece } from "./pieces.ts";

export type Voice = {
  // `queued` pieces follow straight on from the one before.
  speak: (
    text: string,
    opts: {
      speed: number;
      queued: boolean;
      onStart: () => void;
      onWord: (index: number, length?: number) => void;
      onEnd: () => void; // also when cut short
    },
  ) => void;
  stop: () => void;
};

export type PlayerState = {
  open: boolean; // started and not finished or closed
  playing: boolean;
  index: number;
  char: number | null; // within the piece
};

const IDLE: PlayerState = { open: false, playing: false, index: 0, char: null };

export function createPlayer(
  pieces: Piece[],
  voice: Voice,
  initialSpeed: number,
  onChange: (s: PlayerState) => void,
  onFinish?: () => void, // read to the end, not closed by hand
) {
  let state = IDLE;
  let speed = initialSpeed;
  // Goes up whenever speech is started or stopped by hand, so callbacks from
  // speech that was cut short can tell they are out of date.
  let run = 0;

  const set = (next: Partial<PlayerState>) => {
    state = { ...state, ...next };
    onChange(state);
  };
  const clock = createCharClock((char) => set({ char }));

  function halt() {
    run++;
    clock.stop();
    if (state.playing) voice.stop();
  }

  function say(queued: boolean) {
    const my = run;
    const { text } = pieces[state.index];
    let started = false;
    voice.speak(text, {
      speed,
      queued,
      onStart() {
        if (my !== run) return;
        started = true;
        clock.start(text, speed);
      },
      onWord(index, length) {
        if (my === run) clock.word(index, length);
      },
      onEnd() {
        if (my !== run) return;
        // Refused by the browser. Without this it would race to the end.
        if (!started) return pause();
        clock.finish();
        if (state.index + 1 >= pieces.length) {
          close();
          onFinish?.();
          return;
        }
        set({ index: state.index + 1, char: null });
        say(true);
      },
    });
  }

  function play(index = state.index) {
    if (!pieces[index]) return;
    halt();
    set({ open: true, playing: true, index, char: null });
    say(false);
  }
  function pause() {
    if (!state.playing) return;
    halt();
    set({ playing: false, char: null });
  }
  function close() {
    halt();
    if (state !== IDLE) set(IDLE);
  }

  return {
    play,
    pause,
    close,
    skip(by: number) {
      const index = Math.min(pieces.length - 1, Math.max(0, state.index + by));
      if (state.playing) play(index);
      else set({ index });
    },
    setSpeed(next: number) {
      speed = next;
      if (state.playing) play();
    },
  };
}

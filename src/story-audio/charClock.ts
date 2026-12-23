// Follows which character of a piece is being spoken. Voices that report word
// positions keep it exact; between reports, and for voices that never report,
// it moves at the voice's average pace, learned from each finished piece.
// Some voices (Chrome on a Mac) report every word at once when they start;
// those reports are ignored.

const HAN = /\p{Script=Han}/u;
const OTHER_SPOKEN = /[\p{L}\p{N}]/u;
const PAUSE = /[，；：、。！？,;:!?…]/;
const SILENCE = 200; // ms of quiet around each piece, not part of the pace
const MAX_LEAD = 3; // characters it may run past the last reported word

// What is learned about the voice carries over between stories. Kept per
// speed, because voices don't slow down and speed up evenly.
const paces = new Map<number, number>(); // speed → ms per character
const paceAt = (speed: number) => paces.get(speed) ?? 230 / speed;
let ignoreReports = false;

// Time a character takes, in average characters.
function weight(c: string): number {
  if (HAN.test(c)) return 1;
  if (OTHER_SPOKEN.test(c)) return 0.4;
  return PAUSE.test(c) ? 1.5 : 0;
}

const length = (text: string) => [...text].reduce((n, c) => n + weight(c), 0);

export type CharClock = {
  start: (text: string, speed: number) => void;
  word: (index: number, length?: number) => void; // the voice reached this word
  finish: () => void; // the piece was spoken to its end
  stop: () => void;
};

export function createCharClock(onChar: (index: number) => void): CharClock {
  let text = "";
  let speed = 1;
  let startedAt = 0;
  let limit = Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const ms = (s: string) => length(s) * paceAt(speed);

  // Show the character at `index`, then keep going. `late`: how long ago the
  // voice got there.
  function goTo(index: number, late = 0) {
    clearTimeout(timer);
    let wait = -late;
    // Punctuation is a wait, not a place to point at.
    while (index < text.length && !OTHER_SPOKEN.test(text[index]))
      wait += ms(text[index++]);
    if (index >= text.length || index >= limit) return;
    timer = setTimeout(
      () => {
        onChar(index);
        timer = setTimeout(() => goTo(index + 1), ms(text[index]));
      },
      Math.max(0, wait),
    );
  }

  return {
    start(t, s) {
      text = t;
      speed = s;
      startedAt = Date.now();
      limit = Infinity;
      goTo(0);
    },
    word(index, wordLength) {
      if (ignoreReports || index >= text.length) return;
      const elapsed = Date.now() - startedAt;
      const spoken = text.slice(0, index);
      if (length(spoken) >= 3 && elapsed < ms(spoken) * 0.35) {
        // Nobody talks this fast. Go back to where the pace says we are.
        ignoreReports = true;
        limit = Infinity;
        let at = 0;
        while (at < text.length && ms(text.slice(0, at + 1)) <= elapsed) at++;
        return goTo(at, elapsed - ms(text.slice(0, at)));
      }
      limit = index + (wordLength || MAX_LEAD);
      goTo(index);
    },
    finish() {
      clearTimeout(timer);
      // The last pause isn't spoken.
      const units = length(text.replace(/[^\p{L}\p{N}]+$/u, ""));
      if (units < 4) return; // too short to judge the pace by
      const measured = (Date.now() - startedAt - SILENCE) / units;
      if (measured > 60 && measured < 1500)
        paces.set(speed, (paceAt(speed) + measured) / 2);
    },
    stop() {
      clearTimeout(timer);
    },
  };
}

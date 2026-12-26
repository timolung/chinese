// When everything happens, in frames. 30 a second, and 120 beats a minute, so
// a beat is 15 frames; every cut is on one. The page and the music both follow
// this.

export const FPS = 30;
export const BEAT = 15;
export const LENGTH = 1530;

export const AT = {
  grid: 0,
  miss: 90, // the paw taps the wrong one
  zoom: 126, // into the right one
  pair: 150, // the two characters, compared
  read: 330, // "Congrats! You just read Chinese."
  wall: 420,
  game: 480,
  timed: 540,
  lookalikes: 720,
  board: 810,
  flashcard: 870,
  lesson: 930,
  breakdown: 990,
  story: 1050,
  listen: 1110,
  feed: 1170,
  streak: 1230,
  growth: 1275,
  yourTurn: 1380,
  again: 1500, // the first picture slides back in
};

// Within `pair`: what is pointed out, and when.
export const COMPARE = { long: 15, mo: 30, short: 60, lines: 66, gap: 80, wei: 90 };

// Within `read`: how long after "Congrats!" the rest comes.
export const CONGRATS = 30;

// Within `wall`: the number climbs, the sound with it, and then it is on fire.
export const COUNT = { done: 30, climb: (p) => 1 - (1 - p) ** 1.5 };

// Within `growth`: "learned" passes "new words", which happens `crossing` of the
// way along the chart, and the lines are done.
export const MONTH = { passes: 60, done: 75, crossing: 0.745 };

// Within `game`: the music builds from `wall` until "a game.", where the beat
// drops. The shades land on the beat after.
export const JOKE = { lands: 6, line: 30, shades: 45 };
